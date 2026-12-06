import { validateUseCase } from './usecase.js';
import { positions, text, paths, image } from './uml-render.js';
import { presentation, palette, glyph } from './uml-style.js';
import { useCaseLayout } from './usecase-layout.js';

function actorFigure(n, style, color) {
  const cx=n.x+n.width/2, y=n.y;
  if(style.actorStyle==='stick') return `<g data-actor-style="stick" fill="none" stroke="${color}" stroke-width="2.2"><circle cx="${cx}" cy="${y+50}" r="12"/><path d="M${cx},${y+62} V${y+106} M${cx-34},${y+90} H${cx+34} M${cx},${y+106} L${cx-23},${y+132} M${cx},${y+106} L${cx+23},${y+132}"/></g>`;
  const key=`actor-${n.id}`;
  return `<g data-actor-style="avatar"><defs><radialGradient id="${key}-head" cx="30%" cy="25%" r="80%"><stop stop-color="#fff0d8"/><stop offset="0.65" stop-color="#dfb58a"/><stop offset="1" stop-color="#a67857"/></radialGradient><linearGradient id="${key}-body" x1="0" x2="1"><stop stop-color="${color}"/><stop offset="0.45" stop-color="#c4e0ef"/><stop offset="1" stop-color="${color}"/></linearGradient></defs><ellipse cx="${cx+3}" cy="${y+126}" rx="39" ry="7" fill="#20364b" opacity="0.15"/><path d="M${cx-30},${y+116} V${y+94} Q${cx-30},${y+76} ${cx-13},${y+76} H${cx+21} Q${cx+38},${y+76} ${cx+38},${y+94} V${y+116} Z" fill="#647d93"/><path d="M${cx-34},${y+112} V${y+90} Q${cx-34},${y+72} ${cx-17},${y+72} H${cx+17} Q${cx+34},${y+72} ${cx+34},${y+90} V${y+112} Q${cx},${y+122} ${cx-34},${y+112} Z" fill="url(#${key}-body)" stroke="${color}" stroke-width="1.4"/><path d="M${cx-9},${y+60} V${y+76} Q${cx},${y+86} ${cx+9},${y+76} V${y+60}" fill="#c99c74"/><ellipse cx="${cx+2}" cy="${y+48}" rx="18" ry="21" fill="#8d694f"/><ellipse cx="${cx}" cy="${y+45}" rx="18" ry="21" fill="url(#${key}-head)"/><path d="M${cx-12},${y+36} Q${cx-4},${y+27} ${cx+7},${y+31}" stroke="#fff7e8" stroke-width="3" fill="none" opacity="0.7"/></g>`;
}

export async function renderUseCase(model) {
  validateUseCase(model);
  const style=presentation(model), {graph,relations,systemTitle,header,actors,cases}=useCaseLayout(model,style), boxes=positions(graph), b=boxes.get('$system');
  const data=new Map([...actors,...cases].map(n=>[n.id,n]));
  const background=`<rect data-system="boundary" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${style.theme==='classic'?'#fff':'#f7f9fc'}" stroke="#7996aa" stroke-width="1.8"/>`;
  const shapes=[];
  for(const actor of actors) {
    const n=boxes.get(actor.id),cx=n.x+n.width/2,color=style.theme==='classic'?'#42566a':['#326cbb','#a46a14','#27734c','#7750a5'][actor.index%4];
    shapes.push(`<g data-actor="${actor.id}">${text(['«actor»'],cx,n.y+14,11,false,true)}${actorFigure(n,style,color)}${text(n.lines,cx,n.y+153,14,true,true)}</g>`);
  }
  for(const c of cases) {
    const n=boxes.get(c.id),cx=n.x+n.width/2,cy=n.y+n.height/2,[fill,stroke]=palette(c.icon??'action',style);
    const rear=style.theme==='expressive'?`<ellipse cx="${cx+3}" cy="${cy+4}" rx="${n.width/2}" ry="${n.height/2}" fill="#c6d3df"/>`:'';
    shapes.push(`<g data-usecase="${c.id}">${rear}<ellipse cx="${cx}" cy="${cy}" rx="${n.width/2}" ry="${n.height/2}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>${style.icons?glyph(c.icon??'action',n.x+36,cy-11,stroke):''}${text(n.lines,cx+(style.icons?20:0),cy-(n.lines.length-1)*19/2+5,14,true,true)}</g>`);
  }
  const routed=paths(graph,boxes,data,relations);
  const title=`<rect x="${b.x+1}" y="${b.y+1}" width="${b.width-2}" height="${header}" fill="${style.theme==='classic'?'#f0f2f4':'#dfeafb'}"/>${style.icons?glyph('provision',b.x+16,b.y+14,'#326cbb'):''}${text(systemTitle,b.x+(style.icons?50:16),b.y+29,16,true)}`;
  return {...image(model,graph,background+routed.strokes+shapes.join('')+title+routed.labels,'UML · DIAGRAMA DE CASOS DE USO','Nodiagranm · «actor»: papel externo · linha: associação · «include»: aponta ao incluído · «extend»: aponta ao caso base · sem ordem de execução'),boxes,routes:routed.routes};
}
