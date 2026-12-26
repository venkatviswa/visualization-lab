// One slide as a .pptx file, which PowerPoint, Keynote and Google Slides open: the title as text, the finished picture, a link to
// the interactive page on both the picture and a line under it, and speaker notes. Written by hand, with no dependency.
import { zip } from '../src/zip.mjs';

const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const emu = inches => Math.round(inches * 914400);
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', TYPE = 'application/vnd.openxmlformats-officedocument.';
const rels = list => HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(([id, type, target, external]) => `<Relationship Id="${id}" Type="${REL + type}" Target="${xml(target)}"${external ? ' TargetMode="External"' : ''}/>`).join('') + '</Relationships>';
const box = (x, y, w, h) => `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>`;
const GROUP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const MAP = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const rgb = c => `<a:srgbClr val="${c}"/>`;
const theme = accent => HEAD + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Visualization Lab"><a:themeElements><a:clrScheme name="Lab"><a:dk1>${rgb('1D2733')}</a:dk1><a:lt1>${rgb('FFFFFF')}</a:lt1><a:dk2>${rgb('44546A')}</a:dk2><a:lt2>${rgb('E7E6E6')}</a:lt2>${[1, 2, 3, 4, 5, 6].map(i => `<a:accent${i}>${rgb(accent)}</a:accent${i}>`).join('')}<a:hlink>${rgb(accent)}</a:hlink><a:folHlink>${rgb(accent)}</a:folHlink></a:clrScheme><a:fontScheme name="Lab"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Lab"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${'<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const text = (id, name, ph, at, runs) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr${ph ? '><a:spLocks noGrp="1"/></p:cNvSpPr>' : ' txBox="1"/>'}<p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${at ? at + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' : ''}</p:spPr><p:txBody><a:bodyPr wrap="square" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/>${runs}</p:txBody></p:sp>`;

// The picture's place on a 13.33 by 7.5 inch slide, and the size it has to be drawn at to fill that place without cropping.
const PICTURE = { x: 0.5, y: 1.2, w: 12.33, h: 5.5 };
export const pictureSize = { width: 1600, height: Math.round(1600 * PICTURE.h / PICTURE.w) };

// The address behind a slide's link: a web address, or the name of a file kept beside the presentation.
export function linkTo(address) {
  const s = String(address || '').trim(); if (!s) return '';
  let u; try { u = new URL(s); } catch { throw Error('Give the whole address of the page, starting with https://'); }
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) throw Error('Give a web address that starts with https://');
  return u.href;
}
// colors: { background, ink, accent } as six hex digits, from the page's own look.
export function slide({ title, picture, alt, link, notes = '', colors = {} }) {
  const { background = 'FFFFFF', ink = '1D2733', accent = '2B59C3' } = colors;
  const run = (t, size, color, extra = '', bold = false) => `<a:r><a:rPr lang="en-US" sz="${size}"${bold ? ' b="1"' : ''} dirty="0"><a:solidFill>${rgb(color)}</a:solidFill>${extra}</a:rPr><a:t>${xml(t)}</a:t></a:r>`;
  const click = `<a:hlinkClick r:id="rId3" tooltip="Open the interactive version"/>`;
  const body = '<p:cSld><p:bg><p:bgPr><a:solidFill>' + rgb(background) + '</a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' + GROUP
    + text(2, 'Title', '<p:ph type="title"/>', box(0.5, 0.3, 12.33, 0.8), `<a:p>${run(title, 2800, ink, '', true)}</a:p>`)
    + `<p:pic><p:nvPicPr><p:cNvPr id="3" name="Picture" descr="${xml(alt)}">${click}</p:cNvPr><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box(PICTURE.x, PICTURE.y, PICTURE.w, PICTURE.h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
    + text(4, 'Link', '', box(0.5, 6.8, 12.33, 0.45), `<a:p>${run('Open the interactive version', 1400, accent, click)}</a:p>`) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
  const paragraphs = notes.split('\n').map(l => `<a:p>${l.trim() ? `<a:r><a:rPr lang="en-US"/><a:t>${xml(l)}</a:t></a:r>` : ''}</a:p>`).join('');
  const frame = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr>';
  const master = list => `<p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GROUP}${list}</p:spTree></p:cSld>`;
  const titleShape = text(2, 'Title', '<p:ph type="title"/>', box(0.5, 0.3, 12.33, 0.8), '<a:p><a:endParaRPr lang="en-US"/></a:p>');
  const parts = {
    '[Content_Types].xml': HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'
      + [['presentation', 'presentationml.presentation.main'], ['slideMasters/slideMaster1', 'presentationml.slideMaster'], ['slideLayouts/slideLayout1', 'presentationml.slideLayout'], ['slides/slide1', 'presentationml.slide'], ['notesMasters/notesMaster1', 'presentationml.notesMaster'], ['notesSlides/notesSlide1', 'presentationml.notesSlide'], ['theme/theme1', 'theme'], ['theme/theme2', 'theme']]
        .map(([f, t]) => `<Override PartName="/ppt/${f}.xml" ContentType="${TYPE + t}+xml"/>`).join('') + '</Types>',
    '_rels/.rels': rels([['rId1', 'officeDocument', 'ppt/presentation.xml']]),
    'ppt/presentation.xml': HEAD + `<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId3"/></p:notesMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'slide', 'slides/slide1.xml'], ['rId3', 'notesMaster', 'notesMasters/notesMaster1.xml'], ['rId4', 'theme', 'theme/theme1.xml']]),
    'ppt/slideMasters/slideMaster1.xml': HEAD + `<p:sldMaster ${NS}>${master(titleShape)}${MAP}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2800" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': HEAD + `<p:sldLayout ${NS} type="titleOnly" preserve="1"><p:cSld name="Title only"><p:spTree>${GROUP}${titleShape}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]),
    'ppt/slides/slide1.xml': HEAD + `<p:sld ${NS}>${body}</p:sld>`,
    'ppt/slides/_rels/slide1.xml.rels': rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'image', '../media/image1.png'], ['rId3', 'hyperlink', link, true], ['rId4', 'notesSlide', '../notesSlides/notesSlide1.xml']]),
    'ppt/notesMasters/notesMaster1.xml': HEAD + `<p:notesMaster ${NS}>${master(frame + box(0.75, 0.75, 6, 3.4) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>' + text(3, 'Notes', '<p:ph type="body" idx="1"/>', box(0.75, 4.4, 6, 5), '<a:p><a:endParaRPr lang="en-US"/></a:p>'))}${MAP}</p:notesMaster>`,
    'ppt/notesMasters/_rels/notesMaster1.xml.rels': rels([['rId1', 'theme', '../theme/theme2.xml']]),
    'ppt/notesSlides/notesSlide1.xml': HEAD + `<p:notes ${NS}><p:cSld><p:spTree>${GROUP}${frame}</p:spPr></p:sp>${text(3, 'Notes', '<p:ph type="body" idx="1"/>', '', paragraphs).replace('<a:bodyPr wrap="square" anchor="ctr"><a:normAutofit/></a:bodyPr>', '<a:bodyPr/>')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`,
    'ppt/notesSlides/_rels/notesSlide1.xml.rels': rels([['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'], ['rId2', 'slide', '../slides/slide1.xml']]),
    'ppt/theme/theme1.xml': theme(accent), 'ppt/theme/theme2.xml': theme(accent), 'ppt/media/image1.png': picture
  };
  return zip(Object.entries(parts).map(([name, data]) => ({ name, data })));
}
