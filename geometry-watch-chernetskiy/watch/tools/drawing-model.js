// Offline-only adapter: derive an unbatched, labelled assembly from the
// production geometry without shipping drawing branches to site visitors.
// Exact anchor checks deliberately fail if a future model edit needs review.
export async function buildDrawingWatch(materials) {
    const url = new URL('../js/model.js', import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Cannot read model source for drawing');
    let source = await response.text();
    function replace(anchor, replacement) {
        if (source.split(anchor).length !== 2) throw new Error('Drawing adapter anchor changed: ' + anchor);
        source = source.replace(anchor, replacement);
    }
    replace('const watch = new THREE.Group();', "const watch = new THREE.Group(); let drawingPart='case';");
    replace('const mesh = new THREE.Mesh(geometry,material);',
        'const mesh = new THREE.Mesh(geometry,material); mesh.userData.drawingPart=drawingPart;');
    for (const [anchor, part] of [
        ['const rim=profile(', 'rim'],
        ['cylinder(17.2,0.3,m.dark,0.65);', 'dial'],
        ['const tiles=[];', 'triangles'],
        ['// Skeletonised hands;', 'hands-and-emblem'],
        ['const crystal=cylinder(', 'glass'],
        ['const crownGroup=new THREE.Group();', 'case'],
        ['// Solid back plate with recessed annular bands and etched lettering.', 'back']
    ]) replace(anchor, "drawingPart='" + part + "';\n    " + anchor);
    replace('mesh.rotation.x=base; mesh.rotation.y=baseY;',
        'mesh.rotation.x=0; mesh.rotation.y=0;');
    const cutoff = '    const strap=buildClosedStrap(m);';
    if (source.split(cutoff).length !== 2) throw new Error('Drawing adapter strap boundary changed');
    source = source.slice(0, source.indexOf(cutoff)) + 'return {watch,tiles,secondsHand};\n}';
    source = source.replace(/^import .*buildClosedStrap.*;\r?\n/m, '');
    source = source.replace(/from '([^']+)'/g, (_, path) => "from '" + new URL(path, url).href + "'");
    const blob = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
    try { return (await import(blob)).buildWatch(materials); }
    finally { URL.revokeObjectURL(blob); }
}
