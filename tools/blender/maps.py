import bpy, math, os, random

ROOT = 'public/assets/maps'
TAU = math.pi * 2


def reset(px, ortho, transparent, samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.resolution_x = s.render.resolution_y = px
    s.render.film_transparent = transparent
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.5
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ortho
    cam.location = (0, 0, 10)
    s.collection.objects.link(cam)
    s.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.0
    sun.data.angle = math.radians(20)
    sun.rotation_euler = (math.radians(30), math.radians(-20), math.radians(25))
    s.collection.objects.link(sun)


def render(name):
    bpy.context.scene.render.filepath = os.path.join(ROOT, name)
    bpy.ops.render.render(write_still=True)


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k.startswith('_'):
            setattr(n, k[1:], v)
        else:
            n.inputs[k].default_value = v
    return n


def link(nt, a, b):
    nt.links.new(a, b)


def math_node(nt, op, a, b=None):
    n = node(nt, 'ShaderNodeMath', _operation=op)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            link(nt, v, n.inputs[i])
    return n.outputs[0]


def torus(nt, r):
    uv = node(nt, 'ShaderNodeTexCoord').outputs['UV']
    sep = node(nt, 'ShaderNodeSeparateXYZ')
    link(nt, uv, sep.inputs[0])
    u = math_node(nt, 'MULTIPLY', sep.outputs[0], TAU)
    v = math_node(nt, 'MULTIPLY', sep.outputs[1], TAU)
    comb = node(nt, 'ShaderNodeCombineXYZ')
    link(nt, math_node(nt, 'MULTIPLY', math_node(nt, 'COSINE', u), r), comb.inputs[0])
    link(nt, math_node(nt, 'MULTIPLY', math_node(nt, 'SINE', u), r), comb.inputs[1])
    link(nt, math_node(nt, 'MULTIPLY', math_node(nt, 'COSINE', v), r), comb.inputs[2])
    return comb.outputs[0], math_node(nt, 'MULTIPLY', math_node(nt, 'SINE', v), r)


def noise4(nt, r, scale, detail=6, rough=0.55):
    vec, w = torus(nt, r)
    n = node(nt, 'ShaderNodeTexNoise', _noise_dimensions='4D', Scale=scale, Detail=detail, Roughness=rough)
    link(nt, vec, n.inputs['Vector'])
    link(nt, w, n.inputs['W'])
    return n.outputs['Fac']


def voronoi4(nt, r, scale, feature='F1', out='Distance'):
    vec, w = torus(nt, r)
    n = node(nt, 'ShaderNodeTexVoronoi', _voronoi_dimensions='4D', _feature=feature, Scale=scale)
    link(nt, vec, n.inputs['Vector'])
    link(nt, w, n.inputs['W'])
    return n.outputs[out]


def ramp(nt, fac, stops):
    n = node(nt, 'ShaderNodeValToRGB')
    els = n.color_ramp.elements
    while len(els) < len(stops):
        els.new(0.5)
    for e, (pos, col) in zip(els, stops):
        e.position = pos
        e.color = (*col, 1)
    link(nt, fac, n.inputs[0])
    return n.outputs[0]


def mix(nt, fac, a, b):
    n = node(nt, 'ShaderNodeMix', _data_type='RGBA')
    link(nt, fac, n.inputs['Factor'])
    for sock, v in ((n.inputs['A'], a), (n.inputs['B'], b)):
        if isinstance(v, tuple):
            sock.default_value = (*v, 1)
        else:
            link(nt, v, sock)
    return n.outputs['Result']


def surface(color, height, rough=0.7, emit=None, emit_k=0.0, bump=0.6):
    m = bpy.data.materials.new('surf')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    c = color(nt)
    link(nt, c, p.inputs['Base Color'])
    h = height(nt) if height else None
    if h is not None:
        b = node(nt, 'ShaderNodeBump', Strength=bump)
        link(nt, h, b.inputs['Height'])
        link(nt, b.outputs['Normal'], p.inputs['Normal'])
    if emit:
        e = emit(nt)
        link(nt, e, p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = emit_k
    return m


def tile(name, px, m):
    reset(px, 2.0, False)
    bpy.ops.mesh.primitive_plane_add(size=2)
    bpy.context.object.data.materials.append(m())
    bpy.context.scene.render.image_settings.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = 85
    render(name)


def edge_mask(nt, r, scale, width):
    d = voronoi4(nt, r, scale, 'DISTANCE_TO_EDGE')
    return math_node(nt, 'LESS_THAN', d, width)


def volcano_floor(nt):
    rock = ramp(nt, noise4(nt, 1.2, 3.0), [(0.3, (0.05, 0.04, 0.04)), (0.7, (0.16, 0.12, 0.11))])
    return mix(nt, edge_mask(nt, 1.0, 0.9, 0.018), rock, (0.9, 0.2, 0.02))


def volcano_glow(nt):
    lava = ramp(nt, noise4(nt, 1.0, 6.0), [(0.35, (0.9, 0.12, 0.0)), (0.65, (1.0, 0.4, 0.05))])
    return mix(nt, edge_mask(nt, 1.0, 0.9, 0.018), (0, 0, 0), lava)


def ice_floor(nt):
    base = ramp(nt, noise4(nt, 1.0, 2.5, 4), [(0.3, (0.12, 0.24, 0.34)), (0.75, (0.24, 0.42, 0.55))])
    return mix(nt, edge_mask(nt, 1.0, 1.0, 0.01), base, (0.75, 0.9, 1.0))


def ruins_floor(nt):
    stone = ramp(nt, voronoi4(nt, 1.0, 1.3, 'F1', 'Color'), [(0.2, (0.26, 0.23, 0.18)), (0.8, (0.42, 0.37, 0.28))])
    grime = ramp(nt, noise4(nt, 1.5, 4.0), [(0.4, (0.6, 0.6, 0.6)), (0.7, (1.0, 1.0, 1.0))])
    m = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=1.0)
    link(nt, stone, m.inputs['A'])
    link(nt, grime, m.inputs['B'])
    return mix(nt, edge_mask(nt, 1.0, 1.3, 0.025), m.outputs['Result'], (0.1, 0.16, 0.07))


def jungle_floor(nt):
    grass = ramp(nt, noise4(nt, 1.0, 5.0), [(0.25, (0.05, 0.13, 0.04)), (0.75, (0.14, 0.26, 0.07))])
    dirt = math_node(nt, 'GREATER_THAN', noise4(nt, 1.3, 1.6, 3), 0.58)
    return mix(nt, dirt, grass, (0.22, 0.15, 0.08))


def wall_rock(dark, light, scale=3.0):
    return lambda nt: ramp(nt, noise4(nt, 1.0, scale), [(0.3, dark), (0.7, light)])


def blocks(dark, light, grout):
    def f(nt):
        stone = ramp(nt, voronoi4(nt, 1.0, 2.0, 'F1', 'Color'), [(0.2, dark), (0.8, light)])
        return mix(nt, edge_mask(nt, 1.0, 2.0, 0.05), stone, grout)
    return f


def noise_h(r, scale):
    return lambda nt: noise4(nt, r, scale)


def edge_h(scale):
    return lambda nt: voronoi4(nt, 1.0, scale, 'DISTANCE_TO_EDGE')


def flat(rgb, rough=0.5, metal=0.0, emit=0.0, alpha=1.0):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*rgb, 1)
        p.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    return m


def put(o, m, smooth=True):
    if smooth:
        bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return o


def rock(loc, size, m, seed, sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=loc)
    o = bpy.context.object
    rnd = random.Random(seed)
    for v in o.data.vertices:
        v.co *= 0.8 + rnd.random() * 0.4
    o.scale = size
    o.rotation_euler = (rnd.random(), rnd.random(), rnd.random() * TAU)
    return put(o, m, False)


def cyl(loc, r, depth, m, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    return put(bpy.context.object, m, verts > 8)


def cone(loc, r, depth, m, rot=(0, 0, 0), verts=6):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0, depth=depth, location=loc, rotation=rot)
    return put(bpy.context.object, m, False)


def ball(loc, r, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=24, ring_count=12)
    o = bpy.context.object
    o.scale = scale
    return put(o, m)


def sprite(name, px, ortho, build):
    reset(px, ortho, True, 64)
    build()
    render(name)


def volcano_pillar():
    basalt, lava = flat((0.12, 0.1, 0.09), 0.8), flat((0.9, 0.2, 0.02), 0.4, 0, 1.8)
    cyl((0, 0, 0), 1.25, 2, basalt, 6)
    cyl((0, 0, 1.0), 0.7, 0.1, lava, 6)
    for i in range(6):
        a = i * TAU / 6 + 0.5
        cyl((math.cos(a) * 1.15, math.sin(a) * 1.15, 0.3), 0.45, 1.4 + 0.3 * (i % 2), basalt, 6)


def ice_pillar():
    ice, core = flat((0.6, 0.85, 1.0), 0.08, 0.1, 0.4), flat((0.85, 0.97, 1.0), 0.05, 0, 1.5)
    rnd = random.Random(3)
    for i in range(7):
        a = i * TAU / 7
        d = 0 if i == 0 else 0.75
        tilt = (math.sin(a) * 0.5 * (d > 0), -math.cos(a) * 0.5 * (d > 0), rnd.random())
        cone((math.cos(a) * d, math.sin(a) * d, 0.5), 0.45 + 0.2 * (i == 0), 2.6 - d, core if i == 0 else ice, tilt)


def ruins_pillar():
    stone, dark = flat((0.62, 0.55, 0.42), 0.85), flat((0.38, 0.33, 0.25), 0.9)
    bpy.ops.mesh.primitive_cube_add(size=2.6, location=(0, 0, -0.6))
    put(bpy.context.object, dark, False)
    cyl((0, 0, 0.4), 1.0, 1.6, stone, 16)
    for i in range(16):
        a = i * TAU / 16
        cyl((math.cos(a) * 1.0, math.sin(a) * 1.0, 0.4), 0.12, 1.62, dark, 8)
    for i in range(4):
        rock((1.3 * math.cos(i * 1.7 + 0.4), 1.3 * math.sin(i * 1.7 + 0.4), 0.8), (0.25, 0.2, 0.18), stone, i)


def jungle_pillar():
    trunk = flat((0.25, 0.16, 0.08), 0.9)
    cyl((0, 0, 0), 0.35, 2, trunk, 12)
    leaf_a, leaf_b = flat((0.12, 0.38, 0.1), 0.7), flat((0.2, 0.5, 0.12), 0.7)
    rnd = random.Random(5)
    for i in range(9):
        a = rnd.random() * TAU
        d = 0 if i == 0 else 0.6 + rnd.random() * 0.7
        ball((math.cos(a) * d, math.sin(a) * d, 1.2 + rnd.random() * 0.4), 0.8 + rnd.random() * 0.3, leaf_a if i % 2 else leaf_b, (1, 1, 0.6))


def lava_pool():
    rim = flat((0.08, 0.06, 0.05), 0.9)
    lava = surface(lambda nt: ramp(nt, noise4(nt, 1.0, 4.0), [(0.3, (0.8, 0.08, 0.0)), (0.7, (1.0, 0.45, 0.05))]), None, 0.4,
                   lambda nt: ramp(nt, noise4(nt, 1.0, 4.0), [(0.3, (0.8, 0.08, 0.0)), (0.7, (1.0, 0.45, 0.05))]), 1.2)
    rnd = random.Random(9)
    bpy.ops.mesh.primitive_circle_add(vertices=24, radius=1.1, fill_type='NGON')
    o = bpy.context.object
    for v in o.data.vertices:
        v.co *= 0.75 + rnd.random() * 0.35
    o.data.materials.append(lava)
    for i in range(10):
        a = i * TAU / 10
        rock((math.cos(a) * 1.25, math.sin(a) * 1.25, 0), (0.3, 0.25, 0.12), rim, i)


def rocks(rgb):
    def f():
        m = flat(rgb, 0.85)
        for i in range(5):
            a = i * 2.3
            rock((math.cos(a) * 0.8 * (i > 0), math.sin(a) * 0.8 * (i > 0), 0), (0.6 - 0.07 * i,) * 2 + (0.3,), m, i + 20)
    return f


def snow():
    white = flat((0.86, 0.92, 1.0), 0.6)
    rnd = random.Random(4)
    for i in range(7):
        a = rnd.random() * TAU
        d = rnd.random() * 0.9
        ball((math.cos(a) * d, math.sin(a) * d, 0), 0.45 + rnd.random() * 0.35, white, (1.3, 1, 0.25))


def shards():
    ice = flat((0.65, 0.88, 1.0), 0.1, 0.1, 0.3)
    rnd = random.Random(8)
    for i in range(6):
        a = rnd.random() * TAU
        d = rnd.random() * 1.0
        cone((math.cos(a) * d, math.sin(a) * d, 0), 0.22, 0.9, ice, (1.3, 0, a), 4)


def slab():
    stone, dark = flat((0.55, 0.49, 0.37), 0.85), flat((0.3, 0.26, 0.2), 0.9)
    rnd = random.Random(2)
    for i in range(4):
        bpy.ops.mesh.primitive_cube_add(size=1, location=((i % 2) * 1.0 - 0.5 + rnd.random() * 0.1, (i // 2) * 1.0 - 0.5, 0), rotation=(0, 0, rnd.random() * 0.25))
        o = bpy.context.object
        o.scale = (0.92, 0.92, 0.1)
        put(o, stone if i != 2 else dark, False)


def fern():
    leaf = flat((0.15, 0.45, 0.1), 0.6)
    for i in range(8):
        a = i * TAU / 8
        ball((math.cos(a) * 0.7, math.sin(a) * 0.7, 0), 0.3, leaf, (2.2, 0.6, 0.3))
        o = bpy.context.object
        o.rotation_euler = (0, 0, a)
    ball((0, 0, 0.1), 0.3, flat((0.1, 0.32, 0.07), 0.6))


def flowers():
    leaf = flat((0.12, 0.35, 0.08), 0.7)
    cols = [(0.95, 0.3, 0.45), (1.0, 0.85, 0.2), (0.7, 0.4, 1.0)]
    rnd = random.Random(6)
    for i in range(6):
        a, d = rnd.random() * TAU, rnd.random() * 0.8
        ball((math.cos(a) * d, math.sin(a) * d, 0), 0.4, leaf, (1, 1, 0.3))
    for i in range(10):
        a, d = rnd.random() * TAU, rnd.random() * 1.0
        ball((math.cos(a) * d, math.sin(a) * d, 0.2), 0.14, flat(cols[i % 3], 0.5))


THEMES = {
    'volcano': dict(
        floor=lambda: surface(volcano_floor, noise_h(1.2, 3.0), 0.8, volcano_glow, 1.6),
        wall=lambda: surface(wall_rock((0.05, 0.04, 0.04), (0.2, 0.15, 0.13)), noise_h(1.0, 4.0), 0.85),
        pillar=volcano_pillar, decals=[lava_pool, rocks((0.1, 0.08, 0.07))]),
    'ice': dict(
        floor=lambda: surface(ice_floor, edge_h(1.0), 0.15, None, 0, 0.3),
        wall=lambda: surface(wall_rock((0.55, 0.75, 0.9), (0.85, 0.95, 1.0), 2.0), noise_h(1.0, 3.0), 0.2),
        pillar=ice_pillar, decals=[snow, shards]),
    'ruins': dict(
        floor=lambda: surface(ruins_floor, edge_h(1.3), 0.85),
        wall=lambda: surface(blocks((0.45, 0.39, 0.28), (0.66, 0.58, 0.43), (0.2, 0.17, 0.12)), edge_h(2.0), 0.85, None, 0, 1.0),
        pillar=ruins_pillar, decals=[slab, rocks((0.5, 0.44, 0.33))]),
    'jungle': dict(
        floor=lambda: surface(jungle_floor, noise_h(1.0, 5.0), 0.8),
        wall=lambda: surface(blocks((0.22, 0.24, 0.16), (0.36, 0.38, 0.24), (0.1, 0.25, 0.06)), edge_h(2.0), 0.85, None, 0, 1.0),
        pillar=jungle_pillar, decals=[fern, flowers]),
}

only = os.environ.get('ONLY')
for name, t in THEMES.items():
    if only and only != name:
        continue
    tile(f'{name}_floor.jpg', 512, t['floor'])
    tile(f'{name}_wall.jpg', 256, t['wall'])
    sprite(f'{name}_pillar.png', 160, 4.0, t['pillar'])
    for i, d in enumerate(t['decals']):
        sprite(f'{name}_decal{i}.png', 128, 3.2, d)
