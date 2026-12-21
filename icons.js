// RE-X 13.2: small line icons shared by the workspace and the life plan.
// Each icon is an inline SVG that takes the text colour; all are decorative (aria-hidden).
(function(){
const paths={
 // Re-X actions
 continue:'M8 5.5l10 6.5-10 6.5z',
 repair:'M3 8h10.5a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
 refurb:'M12 3c.8 3.6 5 5.2 5 10a5 5 0 0 1-10 0c0-2.8 1.6-4 2-6.4 1.3 1 2 2.4 2 3.9 1.2-1.9 1.4-4.6 1-7.5z',
 reman:'M4.5 11a7.5 7.5 0 0 1 13-4.6L19.5 8M19.5 3.5V8H15M19.5 13a7.5 7.5 0 0 1-13 4.6L4.5 16M4.5 20.5V16H9',
 replace:'M4 7.5l8-4 8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9',
 fix:'M14.6 5.4a4 4 0 0 0-5.2 5.2L4 16v4h4l5.4-5.4a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.6-.6-.6-2.6z',
 // engine parts
 DPF:'M4 6h16v12H4zM8 6v12M12 6v12M16 6v12M4 10h16M4 14h16',
 CAC:'M3 5h18M3 19h18M6 5v14M10 5v14M14 5v14M18 5v14',
 EGR:'M5 19v-8a5 5 0 0 1 10 0v5M12 13l3 3 3-3M3 19h4',
 SCR:'M12 3.5c3 3.8 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-5.8 5.5-9.6zM9.5 14a2.5 2.5 0 0 0 2.5 2.5'
};
const icon=(name,cls='')=>paths[name]?'<svg class="rexicon '+cls+'" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="'+paths[name]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>':'';
// Workspace option names (v12) to an action icon.
const forOption=name=>{const n=String(name).toLowerCase();
 if(/continu|keep/.test(n))return 'continue';
 if(/clean|air/.test(n))return 'repair';
 if(/regenerat|thermal/.test(n))return 'refurb';
 if(/reman/.test(n))return 'reman';
 if(/replac|new/.test(n))return 'replace';
 if(/refurb|repair/.test(n))return 'fix';
 return ''};
window.rexIcons={icon,forOption,names:Object.keys(paths)};
})();
