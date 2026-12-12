self.onmessage=async({data:{pixels,width,height}})=>{
 try{
 const m=await TesseractCore()
 const bytes=atob(english),model=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)model[i]=bytes.charCodeAt(i)
 m.FS.writeFile('eng.traineddata',model)
 const api=new m.TessBaseAPI()
 if(api.Init(null,'eng',1)!==0)throw Error()
 const ptr=m._malloc(pixels.length)
 m.HEAPU8.set(pixels,ptr)
 api.SetPageSegMode(6)
 api.SetImage(ptr,width,height,1,width)
 api.SetSourceResolution(240)
 const text=api.GetUTF8Text()
 api.End();m._free(ptr)
 postMessage(text.trim())
 }catch(e){console.error(e);postMessage('')}
}
