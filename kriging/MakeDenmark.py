import shapefile
sf = shapefile.Reader("Denmark.shp")
shapes = sf.shapes()

f = open('denmark.js', 'w')

f.write('var polygons = [\n')

for sha in shapes:
    f.write('[\n[')
    f.write(",".join([str(point[0]) for point in sha.points]))
    f.write('],\n[')
    f.write(",".join([str(point[1]) for point in sha.points]))
    f.write(']\n],\n')

f.write(']\n')
f.close()

