// Minimal OOXML reader: first worksheet, plain values; formulas require cached values.
export async function readXlsx(buffer){
 const view=new DataView(buffer),bytes=new Uint8Array(buffer),files=new Map(),decoder=new TextDecoder();let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
 if(end<0)throw Error('XLSX: contenedor ZIP inválido');let pos=view.getUint32(end+16,true);const count=view.getUint16(end+10,true);
 for(let i=0;i<count;i++){
 if(view.getUint32(pos,true)!==0x02014b50)throw Error('XLSX: directorio ZIP inválido');const method=view.getUint16(pos+10,true),size=view.getUint32(pos+20,true),expanded=view.getUint32(pos+24,true),nl=view.getUint16(pos+28,true),el=view.getUint16(pos+30,true),cl=view.getUint16(pos+32,true),offset=view.getUint32(pos+42,true),name=decoder.decode(bytes.slice(pos+46,pos+46+nl));pos+=46+nl+el+cl;
 if(!name.startsWith('xl/')||!name.endsWith('.xml'))continue;if(expanded>20e6)throw Error('XLSX: hoja demasiado grande');const begin=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true),compressed=bytes.slice(begin,begin+size);let output;
 if(method===0)output=compressed;else if(method===8){const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));output=new Uint8Array(await new Response(stream).arrayBuffer());}else throw Error('XLSX: compresión no compatible');
 const xml=new DOMParser().parseFromString(decoder.decode(output),'application/xml');if(xml.querySelector('parsererror'))throw Error('XLSX: XML inválido');files.set(name,xml);
 }
 const strings=[...(files.get('xl/sharedStrings.xml')?.querySelectorAll('si')||[])].map(si=>[...si.querySelectorAll('t')].map(t=>t.textContent).join(''));
 const sheet=[...files.entries()].filter(([n])=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true}))[0]?.[1];if(!sheet)throw Error('XLSX: no se encontró una hoja');
 const rows=[...sheet.querySelectorAll('sheetData row')].map(row=>{const out=[];for(const c of row.querySelectorAll('c')){const ref=c.getAttribute('r')||'A1';let col=0;for(const ch of ref.match(/^[A-Z]+/)[0])col=col*26+ch.charCodeAt(0)-64;const v=c.querySelector('v')?.textContent??'';if(c.querySelector('f')&&!c.querySelector('v'))throw Error('XLSX: fórmula sin resultado guardado');out[col-1]=c.getAttribute('t')==='s'?strings[Number(v)]:c.getAttribute('t')==='inlineStr'?[...c.querySelectorAll('t')].map(x=>x.textContent).join(''):v;}return out;});
 const headers=rows.shift();if(!headers)throw Error('XLSX vacío');if(new Set(headers).size!==headers.length)throw Error('XLSX: cabeceras duplicadas');return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));
}
