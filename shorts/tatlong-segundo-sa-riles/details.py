"""Make a comparison board from matched uncaptioned preview frames for review."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[2]/'out/riles'
v2=root/'rev2'
im=Image.new("RGB",(1000,1570),"#151b21")
g=ImageDraw.Draw(im)
face=lambda size,b=False: ImageFont.truetype("C:/Windows/Fonts/"+("segoeuib" if b else "segoeui")+".ttf",size)
cream="#f5efe0";gold="#ffb368";aqua="#81d8cb"
g.rectangle((38,28,962,32),fill=gold)
g.text((38,47),"TATLONG SEGUNDO SA RILES     /     540 × 960",font=face(20,True),fill=gold)
g.text((38,72),"Motion and material corrections",font=face(43,True),fill=cream)
g.text((38,147),"01    ORIGINAL",font=face(19,True),fill="#b8c6cf")
g.text((510,147),"02    REVISED",font=face(19,True),fill=aqua)
cases=[(59,(189,356,508,636),'Sleeve contour'),(202,(84,347,520,730),'Brushed steel and chrome'),(652,(0,352,540,826),'Wheel frame and polished rail')]
for idx,(f,crop,desc) in enumerate(cases):
    top=185+idx*456
    for i,folder in enumerate([root,v2]):
        with Image.open(folder/'motion'/f'element-{f:04d}.png') as frame:
            im.paste(frame.crop(crop).resize((452,397),Image.Resampling.LANCZOS),(38+i*472,top))
    g.text((38,top+405),desc,font=face(22,True),fill=cream)
    g.text((960,top+410),f'f{f:04d}    /    {f/30:.2f} s',font=face(18),fill=aqua,anchor="ra")
im.save(v2/'Details.jpg',quality=93,subsampling=0)
