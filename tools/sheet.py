import sys; from PIL import Image
n=sys.argv[1:];o=Image.new('RGB',(1920,540*((len(n)+1)//2)))
for i,k in enumerate(n): o.paste(Image.open(f'shots/{k}.png').convert('RGB').resize((960,540)),((i%2)*960,i//2*540))
o.save('shots/sheet.jpg',quality=88)
