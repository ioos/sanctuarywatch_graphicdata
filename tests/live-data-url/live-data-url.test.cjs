const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const root=require('path').resolve(__dirname, '../../plugins/graphic_data_plugin');
const {JSDOM}=require(root+'/node_modules/jsdom'),parser=require(root+'/node_modules/@babel/parser');
const dom=new JSDOM('<div id="graphGUI"></div><textarea name="figure_interactive_arguments"></textarea>',{runScripts:'outside-only',url:'https://wp.example/'});
const w=dom.window,ctx=dom.getInternalVMContext(),saved=w.document.querySelector('textarea');
const utility=fs.readFileSync(root+'/includes/figures/js/interactive/plotly-utility.js','utf8');
const wanted=['logFormFieldValues','fillFormFieldValues','fetchFigureUploadMetadata','liveDataUrl','fetchFigureData','liveDataUrlField'];
for(const n of parser.parse(utility,{sourceType:'module'}).program.body){
 if(n.type==='ExportNamedDeclaration'&&wanted.includes(n.declaration?.id?.name))vm.runInContext(utility.slice(n.declaration.start,n.declaration.end),ctx);
}
// both figure types read their data through fetchFigureData and show the field
for(const f of ['plotly-timeseries-line.js','plotly-bar.js']){
 const s=fs.readFileSync(root+'/includes/figures/js/interactive/'+f,'utf8');
 assert.match(s,/await fetchFigureData\(figureArguments, figureID\)/,f);
 assert.match(s,/liveDataUrlField\(\)/,f);
 assert.doesNotMatch(s,/fetchFigureUploadMetadata/,f);
}

(async()=>{
 // ---- liveDataUrl: https only, trimmed
 assert.equal(w.liveDataUrl({DataURL:'  https://storage.example/a/data.json '}),'https://storage.example/a/data.json');
 assert.equal(w.liveDataUrl({DataURL:'http://storage.example/a.json'}),'');
 assert.equal(w.liveDataUrl({DataURL:'javascript:alert(1)'}),'');
 assert.equal(w.liveDataUrl({DataURL:'not a url'}),'');
 assert.equal(w.liveDataUrl({}),'');
 assert.equal(w.liveDataUrl(undefined),'');

 // ---- fetchFigureData: live file, then fallback to the uploaded file
 const calls=[],warns=[];
 const uploaded={metadata:{},data:{x:[1],y:[2]}},live={metadata:{},data:{x:[1,2],y:[2,3]}};
 const routes={
  'https://storage.example/ok/data.json':()=>({ok:true,json:async()=>live}),
  'https://storage.example/404/data.json':()=>({ok:false,status:404,statusText:'Not Found'}),
  'https://storage.example/bad/data.json':()=>({ok:true,json:async()=>({rows:[]})}),
  'https://wp.example/wp-json/wp/v2/figure/7?_fields=uploaded_path_json':()=>({ok:true,json:async()=>({uploaded_path_json:'/var/www/wp-content/uploads/data/figure_7/data.json'})}),
  'https://wp.example/wp-content/uploads/data/figure_7/data.json':()=>({ok:true,json:async()=>uploaded}),
 };
 w.fetch=async(url,opts)=>{calls.push([url,opts]);const r=routes[url];if(!r)throw new TypeError('Failed to fetch');return r();};
 w.console.warn=(m)=>warns.push(m);
 const reset=()=>{calls.length=0;warns.length=0;};

 assert.deepEqual(await w.fetchFigureData({DataURL:'https://storage.example/ok/data.json'},7),live);
 assert.deepEqual(calls.map(c=>c[0]),['https://storage.example/ok/data.json']);
 assert.equal(calls[0][1].cache,'no-cache');
 assert.equal(warns.length,0);

 for(const bad of ['https://storage.example/404/data.json','https://storage.example/bad/data.json','https://storage.example/offline/data.json']){
  reset();
  assert.deepEqual(await w.fetchFigureData({DataURL:bad},7),uploaded,bad);
  assert.equal(calls.length,3,bad);
  assert.equal(warns.length,1,bad);
  assert.match(warns[0],/Showing the uploaded file instead/);
 }

 reset();
 assert.deepEqual(await w.fetchFigureData({DataURL:''},7),uploaded);
 assert.deepEqual(calls.map(c=>c[0]),['https://wp.example/wp-json/wp/v2/figure/7?_fields=uploaded_path_json','https://wp.example/wp-content/uploads/data/figure_7/data.json']);

 // ---- liveDataUrlField: filled from saved settings, saved on change
 saved.value=JSON.stringify([['XAxis','Date'],['DataURL','https://storage.example/ok/data.json']]);
 const row=w.liveDataUrlField();
 w.document.getElementById('graphGUI').append(row);
 const input=w.document.getElementById('DataURL');
 assert.equal(input.name,'plotFields');
 assert.equal(input.type,'url');
 assert.equal(input.value,'https://storage.example/ok/data.json');
 assert.equal(row.querySelector('label').htmlFor,'DataURL');
 input.value='  https://storage.example/new/data.json  ';
 input.dispatchEvent(new w.Event('change'));
 assert.deepEqual(JSON.parse(saved.value),[['DataURL','https://storage.example/new/data.json']]);
 saved.value='[]';
 assert.equal(w.liveDataUrlField().querySelector('input').value,'');

 console.log('PASS: https-only live URL, live fetch with no-cache, fallback to the uploaded file on HTTP error, bad layout and network error, and the settings field round trip.');
})().catch(e=>{console.error(e);process.exit(1);});
