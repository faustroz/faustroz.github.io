"""Build public/pocus/sim/ct.bin.gz from a CT and its TotalSegmentator `--ml` labels.

CT: tests/reference_files/example_ct.nii.gz in github.com/wasserth/TotalSegmentator (Apache-2.0).
Labels: TotalSegmentator -i ct.nii.gz -o seg.nii.gz --ml --fast
Usage: python pocus-volume.py ct.nii.gz seg.nii.gz   (needs nibabel, numpy, scipy)

Layout: 12-byte header (nx, ny, nz as int32), then nx*ny*nz echo bytes, then as many material bytes.
Axes are x = patient right, y = anterior, z = superior; x varies fastest.
"""
import gzip, sys
import nibabel as nib, numpy as np
from scipy import ndimage

SOFT, BONE, GAS, OUTSIDE, FLUID = range(5)
ct_image = nib.as_closest_canonical(nib.load(sys.argv[1]))
ct = np.asanyarray(ct_image.dataobj).astype(np.float32)
seg = np.asanyarray(nib.as_closest_canonical(nib.load(sys.argv[2])).dataobj)

body = np.zeros(ct.shape, bool)
for z in range(ct.shape[2]):
    parts, n = ndimage.label(ct[:, :, z] > -300)
    if n:
        largest = np.argmax(ndimage.sum(np.ones_like(parts), parts, range(1, n + 1))) + 1
        body[:, :, z] = ndimage.binary_fill_holes(parts == largest)

echo = np.full(ct.shape, 90, np.uint8)
material = np.full(ct.shape, SOFT, np.uint8)
echo[(ct > -200) & (ct < -30)] = 125          # fat
echo[(ct >= 20) & (ct < 150)] = 72            # muscle and unlabelled soft tissue
for label, value in {1: 110, 2: 68, 3: 68, 5: 100, 7: 115, 6: 105, 18: 112, 19: 108, 20: 118}.items():
    echo[seg == label] = value
echo[np.isin(seg, [2, 3]) & (ct < 10)] = 190  # renal sinus fat
fluid = np.isin(seg, [4, 21, 51, 52, 62, 63, 64])
echo[fluid], material[fluid] = 6, FLUID
bone = ct > 200
echo[bone], material[bone] = 235, BONE
gas = (ct < -400) | np.isin(seg, range(10, 15))
echo[gas], material[gas] = 215, GAS
echo[~body], material[~body] = 0, OUTSIDE

with gzip.GzipFile("public/pocus/sim/ct.bin.gz", "wb", 9, mtime=0) as out:
    out.write(np.array(ct.shape, "<i4").tobytes())
    out.write(echo.tobytes(order="F"))
    out.write(material.tobytes(order="F"))

print("shape", ct.shape, "spacing", ct_image.header.get_zooms())
for name, label in {"sternum": 116, "liver": 5, "kidney_r": 2, "bladder": 21}.items():
    at = np.argwhere(seg == label)
    print(name, (at.min(0).tolist(), at.max(0).tolist()) if len(at) else None)
