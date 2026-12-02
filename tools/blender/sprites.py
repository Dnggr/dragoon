import bpy, math, os

ROOT = 'public/assets/sprites'
R90 = math.pi / 2


def reset(w, h, ortho, cy=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 64
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho
    cam.location = (0, cy, 10)
    s.collection.objects.link(cam)
    s.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(25)
    sun.rotation_euler = (math.radians(35), math.radians(-25), math.radians(20))
    s.collection.objects.link(sun)


def mat(rgb, rough=0.45, metal=0.15, emit=0.0):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    c = (rgb, rgb, rgb) if isinstance(rgb, (int, float)) else rgb
    p.inputs['Base Color'].default_value = (*c, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*c, 1)
        p.inputs['Emission Strength'].default_value = emit
    return m


def finish(o, m, smooth=True):
    if smooth:
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return o


def box(loc, size, bevel, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 4
    return finish(o, m)


def cone(loc, r, depth, rot, m, r2=0.0):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot, vertices=32)
    return finish(bpy.context.object, m)


def cyl(loc, r, depth, m, rot=(R90, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=32)
    return finish(bpy.context.object, m)


def ball(loc, r, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=32, ring_count=16)
    o = bpy.context.object
    o.scale = scale
    return finish(o, m)


def render(path):
    bpy.context.scene.render.filepath = os.path.join(ROOT, path)
    bpy.ops.render.render(write_still=True)


def back(deg=65):
    return (math.radians(deg), 0, 0)


def skin_mats():
    return mat(0.92), mat(0.99, 0.3, 0.0), mat(0.3, 0.6, 0.0)


def head(name, build):
    reset(128, 128, 1.6)
    build(*skin_mats())
    render(f'skins3d/{name}_head.png')


def body(name, build):
    reset(128, 128, 2)
    build(*skin_mats())
    render(f'skins3d/{name}_body.png')


CY = -0.16


def drake_head(hide, horn, dark):
    ball((0, CY, 0), 0.5, hide, (1.15, 1.0, 0.55))
    ball((0, CY + 0.5, -0.04), 0.4, hide, (0.85, 1.2, 0.5))
    for sx in (-1, 1):
        cone((sx * 0.4, CY - 0.45, 0.12), 0.19, 0.85, (math.radians(78), 0, math.radians(sx * 28)), horn)
        cone((sx * 0.6, CY - 0.05, 0.0), 0.08, 0.4, (math.radians(85), 0, math.radians(sx * 75)), horn)
        ball((sx * 0.38, CY + 0.3, 0.2), 0.13, hide, (1.3, 0.8, 0.6))
        ball((sx * 0.13, CY + 0.88, 0.1), 0.045, dark)
    for i in range(3):
        cone((0, CY - 0.1 - i * 0.24, 0.24), 0.08 - i * 0.015, 0.28, back(60), horn)


def drake_body(hide, horn, dark):
    box((0, 0, -0.05), (1.62, 1.62, 0.4), 0.32, hide)
    for row, gy in enumerate((0.5, 0.12, -0.26, -0.64)):
        for gx in ((-0.5, 0.0, 0.5) if row % 2 == 0 else (-0.25, 0.25)):
            ball((gx, gy, 0.14 + row * 0.03), 0.3, hide, (0.95, 0.75, 0.32))
    for gy in (-0.5, 0.05, 0.6):
        cone((0, gy, 0.3), 0.13, 0.42, back(60), horn)


def wyvern_head(hide, horn, dark):
    ball((0, CY, 0), 0.45, hide, (1.0, 1.05, 0.5))
    ball((0, CY + 0.55, -0.05), 0.33, hide, (0.75, 1.45, 0.45))
    for sx in (-1, 1):
        ball((sx * 0.55, CY - 0.25, 0.0), 0.36, horn, (0.55, 1.25, 0.12))
        for k in range(3):
            box((sx * (0.42 + k * 0.11), CY - 0.15 - k * 0.13, 0.06), (0.05, 0.55, 0.06), 0, dark, (0, 0, math.radians(sx * (18 + k * 10))))
        ball((sx * 0.12, CY + 0.98, 0.08), 0.04, dark)
    cone((0, CY - 0.45, 0.15), 0.1, 0.5, back(75), horn)


def wyvern_body(hide, horn, dark):
    box((0, 0, -0.05), (1.5, 1.66, 0.38), 0.4, hide)
    for sx in (-1, 1):
        ball((sx * 0.62, -0.05, 0.05), 0.5, horn, (0.45, 1.35, 0.12))
        for k in range(3):
            box((sx * 0.6, -0.45 + k * 0.42, 0.12), (0.5, 0.05, 0.05), 0, dark, (0, 0, math.radians(sx * -20)))
    box((0, 0, 0.18), (0.32, 1.4, 0.12), 0.06, hide)


def basilisk_head(hide, horn, dark):
    box((0, CY, 0), (1.1, 0.95, 0.5), 0.28, hide)
    box((0, CY + 0.58, -0.04), (0.7, 0.6, 0.38), 0.2, hide)
    for k in range(7):
        a = math.radians(-60 + k * 20)
        cone((math.sin(a) * 0.55, CY - math.cos(a) * 0.5, 0.15), 0.1, 0.5, (math.radians(80), 0, a), horn)
    for sx in (-1, 1):
        box((sx * 0.3, CY + 0.25, 0.24), (0.34, 0.12, 0.1), 0.04, dark, (0, 0, math.radians(sx * -15)))
        ball((sx * 0.15, CY + 0.84, 0.12), 0.045, dark)


def basilisk_body(hide, horn, dark):
    box((0, 0, -0.05), (1.62, 1.62, 0.42), 0.22, hide)
    for gy in (-0.42, 0.42):
        box((0, gy, 0.18), (1.4, 0.62, 0.16), 0.12, hide)
    box((0, 0, 0.2), (1.4, 0.08, 0.1), 0, dark)
    for sx in (-1, 1):
        for gy in (-0.42, 0.42):
            cone((sx * 0.55, gy, 0.3), 0.11, 0.36, back(55), horn)


def serpent_head(hide, horn, dark):
    ball((0, CY + 0.12, 0), 0.6, hide, (0.95, 1.35, 0.5))
    for sx in (-1, 1):
        ball((sx * 0.5, CY - 0.3, 0.0), 0.24, horn, (0.45, 1.0, 0.2))
        ball((sx * 0.12, CY + 0.9, 0.1), 0.04, dark)
    box((0, CY - 0.1, 0.27), (0.08, 0.7, 0.05), 0, dark)


def serpent_body(hide, horn, dark):
    ball((0, 0, 0), 0.8, hide, (1.0, 1.02, 0.32))
    box((0, 0, 0.24), (0.1, 1.5, 0.05), 0, dark)
    for gy in (-0.5, 0.0, 0.5):
        for sx in (-1, 1):
            ball((sx * 0.38, gy, 0.15), 0.22, hide, (1.2, 0.6, 0.35))


def ironclad_head(hide, horn, dark):
    box((0, CY, 0), (1.15, 1.0, 0.5), 0.12, hide)
    box((0, CY + 0.6, -0.04), (0.78, 0.55, 0.38), 0.1, hide)
    box((0, CY + 0.22, 0.26), (0.85, 0.14, 0.05), 0.02, dark)
    for sx in (-1, 1):
        for sy in (-0.35, 0.05):
            ball((sx * 0.45, CY + sy, 0.25), 0.05, horn)
        box((sx * 0.5, CY - 0.5, 0.05), (0.18, 0.35, 0.22), 0.05, horn)
        ball((sx * 0.14, CY + 0.86, 0.14), 0.045, dark)


def ironclad_body(hide, horn, dark):
    box((0, 0, -0.05), (1.62, 1.62, 0.42), 0.1, hide)
    box((0, 0, 0.18), (1.1, 1.1, 0.1), 0.05, hide)
    box((0, 0, 0.24), (0.5, 0.5, 0.05), 0.03, dark)
    for sx in (-1, 1):
        for sy in (-1, 1):
            ball((sx * 0.68, sy * 0.68, 0.18), 0.06, horn)
            ball((sx * 0.45, sy * 0.45, 0.25), 0.04, horn)


SKINS = {'drake': (drake_head, drake_body), 'wyvern': (wyvern_head, wyvern_body), 'basilisk': (basilisk_head, basilisk_body),
         'serpent': (serpent_head, serpent_body), 'ironclad': (ironclad_head, ironclad_body)}
for name, (h, b) in SKINS.items():
    head(name, h)
    body(name, b)

reset(64, 64, 1.6)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.62)
gem = bpy.context.object
gem.scale = (0.85, 1.15, 0.6)
gem.rotation_euler = (0, 0, math.radians(45))
finish(gem, mat(1.0, 0.15, 0.0, 0.25), smooth=False)
render('pickups/gem.png')

reset(96, 96, 2)
box((0, 0, -0.05), (1.6, 1.6, 0.55), 0.18, mat(0.9))
box((0, 0, 0.24), (1.18, 1.18, 0.08), 0.06, mat(0.55, 0.5))
for sx in (-1, 1):
    for sy in (-1, 1):
        box((sx * 0.66, sy * 0.66, 0.24), (0.26, 0.26, 0.1), 0.05, mat(1.0, 0.35, 0.3))
render('pickups/crate.png')

steel, dark, brass, glow = mat((0.75, 0.78, 0.84), 0.3, 0.9), mat((0.12, 0.13, 0.16), 0.5, 0.6), mat((0.85, 0.62, 0.25), 0.3, 0.9), mat((0.3, 0.8, 1.0), 0.3, 0.0, 6)


def gun(name, build):
    global steel, dark, brass, glow
    reset(64, 128, 2, 1.0)
    steel, dark, brass, glow = mat((0.75, 0.78, 0.84), 0.3, 0.9), mat((0.12, 0.13, 0.16), 0.5, 0.6), mat((0.85, 0.62, 0.25), 0.3, 0.9), mat((0.3, 0.8, 1.0), 0.3, 0.0, 6)
    build()
    render(f'guns/{name}.png')


def heavy():
    cyl((0, 0.3, 0), 0.34, 0.4, dark)
    cyl((0, 1.05, 0.05), 0.19, 1.5, steel)
    for y in (0.7, 1.15):
        cyl((0, y, 0.05), 0.23, 0.08, brass)
    box((0, 1.82, 0.05), (0.5, 0.22, 0.3), 0.05, dark)


def gatling():
    cyl((0, 0.28, 0), 0.36, 0.4, dark)
    for k in range(6):
        a = k * math.pi / 3
        cyl((math.cos(a) * 0.17, 1.05, 0.05 + math.sin(a) * 0.17), 0.065, 1.5, steel)
    for y in (0.75, 1.3, 1.75):
        cyl((0, y, 0.05), 0.27, 0.07, dark)


def railgun():
    box((0, 0.3, 0), (0.6, 0.42, 0.35), 0.08, dark)
    for sx in (-1, 1):
        box((sx * 0.16, 1.1, 0.05), (0.1, 1.55, 0.16), 0.03, steel)
    for y in (0.65, 0.95, 1.25, 1.55):
        box((0, y, 0.02), (0.22, 0.08, 0.1), 0.02, glow)


gun('heavy3d', heavy)
gun('gatling3d', gatling)
gun('rail3d', railgun)


def missile(name, build):
    global steel, dark, brass, glow
    reset(64, 224, 3.5)
    steel, dark, brass, glow = mat((0.82, 0.84, 0.88), 0.35, 0.7), mat((0.12, 0.13, 0.16), 0.5, 0.6), mat((0.85, 0.2, 0.15), 0.4, 0.2), mat((1.0, 0.7, 0.2), 0.3, 0.0, 4)
    build()
    render(f'missiles/{name}.png')


def warhead():
    cyl((0, -0.1, 0), 0.26, 2.2, steel)
    cone((0, 1.32, 0), 0.26, 0.65, (-R90, 0, 0), brass)
    cyl((0, 0.7, 0), 0.27, 0.12, brass)
    cyl((0, -1.3, 0), 0.18, 0.25, dark)
    cyl((0, -1.47, 0), 0.12, 0.1, glow)
    for a in range(4):
        box((0, -0.95, 0), (0.95, 0.45, 0.04), 0.02, dark, (0, math.radians(45 + a * 90), 0))


def hornet():
    cyl((0, -0.1, 0), 0.18, 2.4, mat((0.95, 0.78, 0.15), 0.4, 0.3))
    for y in (-0.6, 0.0, 0.6):
        cyl((0, y, 0), 0.185, 0.18, dark)
    cone((0, 1.38, 0), 0.18, 0.5, (-R90, 0, 0), dark)
    for a in range(2):
        box((0, 0.9, 0), (0.6, 0.18, 0.03), 0.01, dark, (0, math.radians(45 + a * 90), 0))
        box((0, -1.1, 0), (0.75, 0.35, 0.03), 0.01, dark, (0, math.radians(45 + a * 90), 0))
    cyl((0, -1.38, 0), 0.1, 0.1, glow)


missile('warhead3d', warhead)
missile('hornet3d', hornet)
