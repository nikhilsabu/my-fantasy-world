// node pack.mjs RAW.glb OUT.glb: turns Blender's export into the small file the game loads.
// Needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp on the module path (NODE_MODULES_DIR).
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
const req = createRequire((process.env.NODE_MODULES_DIR ?? process.cwd()) + '/x.js');
const load = async (m) => { const x = await import(req.resolve(m)); return x.NodeIO || x.default === undefined || Object.keys(x).length > 1 ? x : x.default; };
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS } = await load('@gltf-transform/extensions'), F = await load('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer'), sharp = (await load('sharp')).default ?? (await load('sharp'));
await MeshoptEncoder.ready;
const [raw, out] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(raw), root = doc.getRoot();
// Movement that never changes from the bind pose adds nothing.
for (const a of root.listAnimations()) for (const c of a.listChannels()) if (c.getTargetPath() === 'scale' || c.getTargetPath() === 'weights') { c.getSampler()?.dispose(); c.dispose(); }
await doc.transform(F.resample({ tolerance: 4e-4 }), F.dedup(), F.prune({ keepAttributes: true }), F.weld(),
  F.textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor/, quality: 84, resize: [2048, 2048] }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal|metallic/, quality: 88 }),
  F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }));
await io.write(out, doc);
console.log((statSync(out).size / 1024).toFixed(0), 'KB;', root.listAnimations().map((a) => a.getName()).join(' '), ';', root.listMaterials().map((m) => `${m.getName()}:${m.getAlphaMode()}`).join(' '));
