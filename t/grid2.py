import sys
from PIL import Image
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
im = [Image.open(f).convert('RGB') for f in files]
w, h = im[0].size
rows = (len(im) + cols - 1) // cols
g = Image.new('RGB', (cols * w + (cols - 1) * 6, rows * h + (rows - 1) * 6))
for i, m in enumerate(im):
    g.paste(m, ((i % cols) * (w + 6), (i // cols) * (h + 6)))
g.save(out)
