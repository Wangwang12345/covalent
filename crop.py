from PIL import Image
im = Image.open(r"D:\softs\WorkBuddydata\2026-12-03-22-07-33\shotfull.png")
w,h = im.size
segs = [(0,0,w,1150),(0,1120,w,2250),(0,2220,w,3350),(0,3320,w,4450),(0,4420,w,h)]
out=[]
for i,s in enumerate(segs):
    im.crop(s).save(rf"D:\softs\WorkBuddydata\2026-12-03-22-07-33\c{i+1}.png")
    out.append(f"c{i+1}: {s}")
print(w,h); print("\n".join(out))