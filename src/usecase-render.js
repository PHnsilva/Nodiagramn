import { validateUseCase } from './usecase.js';
import { positions, text, paths, image } from './uml-render.js';
import { presentation, palette, glyph, laneColors } from './uml-style.js';
import { useCaseLayout } from './usecase-layout.js';
import { systemMark } from './uml-system-mark.js';
import { umlWidth } from './uml-type.js';

function actorFigure(n, style, color) {
  const cx=n.x+n.width/2, y=n.y;
  if(style.actorStyle==='outline') return `<g data-actor-style="outline" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="${cx}" cy="${y+44}" r="20"/><path d="M${cx-34},${y+116} V${y+90} Q${cx-34},${y+79} ${cx-15},${y+75} L${cx-10},${y+69} H${cx+10} L${cx+15},${y+75} Q${cx+34},${y+79} ${cx+34},${y+90} V${y+116} Q${cx},${y+124} ${cx-34},${y+116} Z"/></g>`;
  if(style.actorStyle==='stick') return `<g data-actor-style="stick" fill="none" stroke="${color}" stroke-width="2.2"><circle cx="${cx}" cy="${y+50}" r="12"/><path d="M${cx},${y+62} V${y+106} M${cx-34},${y+90} H${cx+34} M${cx},${y+106} L${cx-23},${y+132} M${cx},${y+106} L${cx+23},${y+132}"/></g>`;
  const key=`actor-${n.id}`;
  return `<g data-actor-style="avatar" data-avatar-design="matte"><defs><radialGradient id="${key}-head" cx="35%" cy="25%" r="85%"><stop stop-color="#f7dac5"/><stop offset="1" stop-color="#ddb193"/></radialGradient><linearGradient id="${key}-body" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#344b68"/></linearGradient></defs><ellipse cx="${cx+2}" cy="${y+132}" rx="36" ry="5" fill="#20364b" opacity="0.10"/><path d="M${cx-31},${y+119} V${y+90} Q${cx-31},${y+70} ${cx-12},${y+70} H${cx+20} Q${cx+39},${y+70} ${cx+39},${y+90} V${y+119} Q${cx+3},${y+128} ${cx-31},${y+119}" fill="#34465f"/><path d="M${cx-34},${y+116} V${y+90} Q${cx-34},${y+71} ${cx-16},${y+71} H${cx+16} Q${cx+34},${y+71} ${cx+34},${y+90} V${y+116} Q${cx},${y+125} ${cx-34},${y+116}" fill="url(#${key}-body)"/><path d="M${cx-13},${y+73} Q${cx},${y+90} ${cx+13},${y+73} L${cx+9},${y+67} H${cx-9} Z" fill="#eaf1f7"/><path d="M${cx-8},${y+60} V${y+74} Q${cx},${y+81} ${cx+8},${y+74} V${y+60}" fill="#d2a58a"/><ellipse cx="${cx+2}" cy="${y+47}" rx="21" ry="24" fill="#bd917c"/><ellipse cx="${cx}" cy="${y+45}" rx="21" ry="24" fill="url(#${key}-head)"/><path d="M${cx-21},${y+43} Q${cx-27},${y+20} ${cx-10},${y+18} Q${cx+2},${y+7} ${cx+19},${y+23} Q${cx+26},${y+30} ${cx+20},${y+43} L${cx+16},${y+33} Q${cx+2},${y+36} ${cx-7},${y+29} L${cx-17},${y+35} Z" fill="#293a51"/><path d="M${cx-11},${y+23} Q${cx},${y+17} ${cx+12},${y+25}" fill="none" stroke="#4f6076" stroke-width="3" stroke-linecap="round"/><ellipse cx="${cx-7}" cy="${y+47}" rx="2" ry="2.6" fill="#394251"/><ellipse cx="${cx+7}" cy="${y+47}" rx="2" ry="2.6" fill="#394251"/><path d="M${cx-5},${y+57} Q${cx},${y+61} ${cx+5},${y+57}" fill="none" stroke="#aa756d" stroke-width="1.8" stroke-linecap="round"/><path d="M${cx-25},${y+91} V${y+110}" stroke="#eef5ff" stroke-width="2" opacity="0.16" stroke-linecap="round"/></g>`;
}

export async function renderUseCase(model) {
  validateUseCase(model);
  const style=presentation(model), {graph,relations,systemTitle,header,actors,cases,regions}=useCaseLayout(model,style), boxes=positions(graph), b=boxes.get('$system');
  const data=new Map([...actors,...cases].map(n=>[n.id,n]));
  const background=`<rect data-system="boundary" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="${style.theme==='classic'?'#fff':'#f7f9fc'}" stroke="#7996aa" stroke-width="1.8"/>`;
  const shapes=[];
  const frames = regions.map((region, index) => {
    const n=boxes.get(region.id), [fill,,stroke]=style.theme==='classic'?['#fff','#fff','#7996aa']:laneColors[index%laneColors.length];
    return `<g data-logical-group="${region.id}"><rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5"${region.group.status==='proposto'?' stroke-dasharray="6 4"':''}/>${text(region.heading,n.x+16,n.y+27,17,true)}${text(region.note,n.x+16,n.y+27+region.heading.length*22,12)}</g>`;
  }).join('');
  for(const actor of actors) {
    const n=boxes.get(actor.id),cx=n.x+n.width/2,color=style.theme==='classic'?'#42566a':['#326cbb','#a46a14','#27734c','#7750a5'][actor.index%4];
    shapes.push(`<g data-actor="${actor.id}">${text(['«actor»'],cx,n.y+12,12,false,true)}${actorFigure(n,style,color)}${text(n.lines,cx,n.y+166,18,true,true)}</g>`);
  }
  const captionBoxes=new Map();
  for(const c of cases) {
    const n=boxes.get(c.id),cx=n.x+n.width/2,cy=n.y+n.height/2;
    const groupIndex=regions.findIndex(r=>r.id===c.group);
    const [fill,stroke]=groupIndex>=0&&style.theme!=='classic'?['#ffffff',laneColors[groupIndex%laneColors.length][2]]:palette(c.icon??'action',style);
    const marked=style.icons&&Boolean(c.icon);
    const captionWidth=n.caption ? (n.caption.marked?32:0)+Math.max(...n.caption.lines.map(line=>umlWidth(line,12)))+8 : 0;
    // Center the use-case name and its complete supporting-system caption as
    // one block. Positioning the caption relative to the ellipse center fails
    // when the caption itself has many lines.
    const nameHeight=n.lines.length*25, contentGap=14;
    const contentHeight=n.caption ? nameHeight+contentGap+n.caption.height : 0;
    const contentTop=n.caption ? (n.height-contentHeight)/2 : 0;
    const titleBaseline=n.caption ? n.y+contentTop+20 : cy-(n.lines.length-1)*12.5+7;
    const iconY=n.caption ? titleBaseline : cy-11;
    const caption=n.caption ? { x:cx-captionWidth/2, y:n.y+contentTop+nameHeight+contentGap, width:captionWidth, height:n.caption.height } : undefined;
    if(caption) captionBoxes.set(c.id,caption);
    shapes.push(`<g data-usecase="${c.id}"><ellipse cx="${cx}" cy="${cy}" rx="${n.width/2}" ry="${n.height/2}" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>${marked?glyph(c.icon,n.x+36,iconY,stroke):''}${text(n.lines,cx+(marked?20:0),titleBaseline,20,true,true)}${caption?systemMark(n.caption,caption.x,caption.y,stroke,c.id):''}</g>`);
  }
  const routed=paths(graph,boxes,data,relations);
  const title=`<rect x="${b.x+1}" y="${b.y+1}" width="${b.width-2}" height="${header}" fill="${style.theme==='classic'?'#f0f2f4':'#dfeafb'}"/>${style.icons?glyph('action',b.x+16,b.y+14,'#326cbb'):''}${text(systemTitle,b.x+(style.icons?50:16),b.y+31,18,true)}`;
  return {...image(model,graph,background+frames+routed.strokes+shapes.join('')+title+routed.labels,'UML · DIAGRAMA DE CASOS DE USO','Nodiagranm · «actor»: papel externo · linha: associação · «include»: aponta ao incluído · «extend»: aponta ao caso base · grupos lógicos sem ordem de execução'),boxes,captionBoxes,routes:routed.routes};
}
