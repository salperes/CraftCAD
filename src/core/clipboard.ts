// Clipboard contents that can be pasted into another drawing: the copied objects plus the
// layers, linetypes and block definitions they depend on (like AutoCAD's COPYCLIP/PASTECLIP).

import type { Vec } from './geom.ts';
import type { Entity, NewEntity, BlockDef } from './entities.ts';
import type { Drawing, Layer, Linetype } from './document.ts';

export interface ClipData {
  ents: NewEntity[];
  base: Vec;
  layers: Layer[];
  linetypes: Linetype[];
  blocks: BlockDef[];
}

const BYNAMES = new Set(['bylayer', 'byblock']);

function stripId(e: Entity): NewEntity {
  const { id: _id, ...rest } = e;
  return rest as NewEntity;
}

/** Block names an entity refers to directly (inserts and dimension geometry blocks). */
function blockRefs(e: { type: string; name?: string; block?: string }): string[] {
  if (e.type === 'insert' && e.name) return [e.name];
  if (e.type === 'dimension' && e.block) return [e.block];
  return [];
}

/** Packs entities of `doc` with everything needed to recreate them in another drawing. */
export function makeClip(doc: Drawing, ents: Entity[], base: Vec): ClipData {
  const blocks = new Map<string, BlockDef>();
  const layers = new Set<string>();
  const ltypes = new Set<string>();
  const visit = (e: Entity | NewEntity) => {
    if (e.layer) layers.add(e.layer);
    if (e.ltype && !BYNAMES.has(e.ltype.toLowerCase())) ltypes.add(e.ltype.toUpperCase());
    for (const name of blockRefs(e as { type: string })) {
      const b = doc.blocks.get(name);
      if (!b || blocks.has(name)) continue;
      blocks.set(name, { name: b.name, base: b.base, entities: b.entities });
      b.entities.forEach(visit);
    }
    if (e.type === 'insert') e.attribs.forEach(visit);
  };
  ents.forEach(visit);
  const layerList = [...layers].map((n) => doc.layers.get(n)).filter((l): l is Layer => !!l).map((l) => ({ ...l }));
  for (const l of layerList) if (!BYNAMES.has(l.ltype.toLowerCase())) ltypes.add(l.ltype.toUpperCase());
  return {
    ents: ents.map(stripId),
    base,
    layers: layerList,
    linetypes: [...ltypes].map((n) => doc.linetypes.get(n)).filter((t): t is Linetype => !!t),
    blocks: [...blocks.values()],
  };
}

const blockKey = (b: BlockDef) => JSON.stringify([b.base, b.entities.map(stripId)]);

/**
 * Adds the layers, linetypes and blocks of `clip` that `doc` lacks (inside the open
 * transaction) and returns the entities to add. Existing layers and named blocks win, as in
 * AutoCAD; an anonymous block whose name is taken by a different definition is renamed.
 */
export function importClip(doc: Drawing, clip: ClipData): NewEntity[] {
  const missingLayers = clip.layers.filter((l) => !doc.layers.has(l.name));
  if (missingLayers.length) {
    doc.touchLayers();
    for (const l of missingLayers) doc.layers.set(l.name, { ...l });
  }
  for (const t of clip.linetypes) if (!doc.linetypes.has(t.name.toUpperCase())) doc.linetypes.set(t.name.toUpperCase(), t);

  const rename = new Map<string, string>();
  const added: BlockDef[] = [];
  const taken = new Set([...doc.blocks.keys(), ...clip.blocks.map((b) => b.name)]);
  for (const b of clip.blocks) {
    const have = doc.blocks.get(b.name);
    if (have && (!b.name.startsWith('*') || blockKey(have) === blockKey(b))) continue;
    let name = b.name;
    if (have) {
      const prefix = /^\*[A-Za-z]+/.exec(b.name)?.[0] ?? '*U';
      let n = 1;
      while (taken.has(prefix + n)) n++;
      name = prefix + n;
      taken.add(name);
      rename.set(b.name, name);
    }
    added.push({ ...b, name });
  }
  const remap = <T extends Entity | NewEntity>(e: T): T => {
    if (e.type === 'insert' && rename.has(e.name)) return { ...e, name: rename.get(e.name)! };
    if (e.type === 'dimension' && e.block && rename.has(e.block)) return { ...e, block: rename.get(e.block)! };
    return e;
  };
  if (added.length) {
    doc.touchBlocks();
    for (const b of added) doc.blocks.set(b.name, { name: b.name, base: b.base, entities: b.entities.map((e) => ({ ...remap(e), id: doc.allocId() })) });
  }
  return clip.ents.map(remap);
}
