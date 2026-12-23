// Windows 10/11 offline builder. No Node, npm, Python or network dependencies.
using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using System.Linq;

class Studio {
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer { MaxJsonLength=268435456 };
 static readonly UTF8Encoding Utf8=new UTF8Encoding(false);
 static string assets,root,compiler,browser,run;
 static string Join(params string[] parts){return Path.Combine(parts);}
 static string Read(string f){return File.ReadAllText(f,Utf8);}
 static void Write(string f,string data){Directory.CreateDirectory(Path.GetDirectoryName(f));File.WriteAllText(f,data,Utf8);}
 static string Quote(string s){if(s.Contains("\""))throw new Exception("路径包含引号");return "\""+s+"\"";}
 static string FindBrowser(){
  foreach(var path in new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles,Environment.SpecialFolder.LocalApplicationData})
   foreach(string bin in new[]{@"Microsoft\Edge\Application\msedge.exe",@"Google\Chrome\Application\chrome.exe"}){
    var f=Join(Environment.GetFolderPath(path),bin);
    if(File.Exists(f))return f;
   }
  return null;
 }
 static string Call(string app,string args,int seconds){
  var psi=new ProcessStartInfo(app,args){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Utf8};
  using(var p=Process.Start(psi)){
   var stdout=p.StandardOutput.ReadToEndAsync();var stderr=p.StandardError.ReadToEndAsync();
   if(!p.WaitForExit(seconds*1000)){try{p.Kill();}catch{} throw new Exception(Path.GetFileName(app)+" 超时。可打开 assets/studio.html 使用手动版。");}
   if(p.ExitCode!=0)throw new Exception(Path.GetFileName(app)+" 退出码 "+p.ExitCode+" "+Trunc(stdout.Result+stderr.Result));
   return stdout.Result;
  }
 }
 static string Trunc(string s){return s.Substring(0,Math.Min(s.Length,400));}
 static string Compile(string name,string flag,string dir){
  string exe=Join(dir,name+".exe");
  Call(compiler,"/nologo /optimize+ /reference:System.Windows.Forms.dll /target:"+(flag=="TEST"?"exe":"winexe")+(flag==""?"":" /define:"+flag)+" /out:"+Quote(exe)+" "+Quote(Join(assets,"CursorSetup.cs")),45);
  return exe;
 }
 static void Archive(string dir,string zip){
  Directory.CreateDirectory(Path.GetDirectoryName(zip));
  using(var z=ZipFile.Open(zip,ZipArchiveMode.Create,Encoding.UTF8)){
   foreach(var f in Directory.GetFiles(dir,"*",SearchOption.AllDirectories)){
    z.CreateEntryFromFile(f,f.Substring(Path.GetDirectoryName(dir).Length+1).Replace('\\','/'),CompressionLevel.Optimal);
   }
  }
  int n=0;
  using(var z=ZipFile.Open(zip,ZipArchiveMode.Read,Encoding.UTF8)){
   foreach(var entry in z.Entries){
    if(entry.Name=="")continue;
    var file=Join(Path.GetDirectoryName(dir),entry.FullName);
    using(var stream=entry.Open())using(var memory=new MemoryStream()){
     stream.CopyTo(memory);if(!memory.ToArray().SequenceEqual(File.ReadAllBytes(file)))throw new Exception("ZIP 校验失败 "+entry.Name);
    }n++;
   }
  }
  if(n!=Directory.GetFiles(dir,"*",SearchOption.AllDirectories).Length)throw new Exception("ZIP 缺少文件");
 }
 static string Safe(string title){
  var s=Regex.Replace(title,@"[<>:""/\\|?*\x00-\x1F]","-");
  if(s.Length>36)s=s.Substring(0,36);return s.TrimEnd(' ','.')+"-光标";
 }
 static void Render(Dictionary<string,object> job,string input,string dest,string qa,string promo){
  var images=new Dictionary<string,string>();
  foreach(string key in new[]{"master","F","A","B","A0","A1","A2","A3","A4","A5","B0","B1","B2","B3","B4","B5","F0","F1","F2","F3","F4","F5"}){
   string dir=key.Length==2?Join(input,"fix"):input;
   var matches=new[]{".png",".jpg",".jpeg",".webp"}.Select(ext=>Join(dir,key+ext)).Where(File.Exists).ToList();
   if(matches.Count>1)throw new Exception("同名图稿重复 "+key);
   if(matches.Count==0){if(key.Length==2)continue;throw new Exception("缺少图稿 "+Join(input,key+".png"));}
   if(new FileInfo(matches[0]).Length>30*1024*1024)throw new Exception("图片超过 30 MB "+key);
   images[key]=Convert.ToBase64String(File.ReadAllBytes(matches[0]));
  }
  var settings=new Dictionary<string,object>();
  foreach(var field in new[]{"character","skin","style","hotspots","accent","ink","gold","motif","promo","reviewedDiagonals"})if(job.ContainsKey(field))settings[field]=job[field];
  var task=Json.Serialize(new {job=settings,images=images}).Replace("<","\\u003c");
  var html=Read(Join(assets,"studio.html")).Replace("application/json\">null</script>","application/json\">"+task+"</script>");
  var path=Join(qa,"render.html");Write(path,html);
  var profile=Join(Path.GetTempPath(),"yt-studio-"+Guid.NewGuid().ToString("N"));
  string text;
  try{
   text=Call(browser,"--headless --no-first-run --no-default-browser-check --disable-background-networking --disable-extensions --disable-sync --user-data-dir="+Quote(profile)+" --virtual-time-budget=60000 --dump-dom "+Quote(new Uri(path).AbsoluteUri),120);
  }finally{
   File.Delete(path);
   try{if(Directory.Exists(profile)&&Path.GetDirectoryName(profile)==Path.GetTempPath().TrimEnd('\\')&&Path.GetFileName(profile).StartsWith("yt-studio-"))Directory.Delete(profile,true);}catch(IOException){}catch(UnauthorizedAccessException){}
  }
  const string tag="<pre id=\"result\">";
  int start=text.IndexOf(tag,StringComparison.Ordinal),end=text.LastIndexOf("</pre>",StringComparison.Ordinal);

  if(start<0||end<start)throw new Exception("浏览器未返回结果，使用 assets/studio.html 打开这四张图继续。");
  string raw=Utf8.GetString(Convert.FromBase64String(text.Substring(start+tag.Length,end-start-tag.Length)));
  var result=Json.Deserialize<Dictionary<string,string>>(raw);
  if(result.ContainsKey("error"))throw new Exception(result["error"]+" "+result["detail"]);
  foreach(var kv in result){
   string[] parts=kv.Key.Split('/');
   if(parts.Length<2||parts.Any(x=>x==""||x==".."||x=="."||x.IndexOfAny(Path.GetInvalidFileNameChars())>=0))throw new Exception("无效文件名");
   string folder=parts[0]=="pack"?dest:parts[0]=="qa"?qa:parts[0]=="promo"?promo:null;
   if(folder==null||!Regex.IsMatch(kv.Key,@"\.(png|cur|ani|json|html|txt)$"))throw new Exception("未知输出");
   var f=Join(folder,Path.Combine(parts.Skip(1).ToArray()));Directory.CreateDirectory(Path.GetDirectoryName(f));
   File.WriteAllBytes(f,Convert.FromBase64String(kv.Value));
  }
  if(File.Exists(Join(qa,"review.txt")))Console.WriteLine("REVIEW "+Read(Join(qa,"review.txt")));
  if(Directory.GetFiles(Join(dest,"透明图片"),"*.png").Length!=15||!File.Exists(Join(dest,"光标试用.html"))||!File.Exists(Join(qa,"marker.png")))throw new Exception("成品不完整");
 }
 static int Main(string[] args){
  try{
   if(args.Length!=3)throw new Exception("Studio.exe doctor|plan|build|promo Skill目录 工程目录");
   compiler=Join(Environment.GetFolderPath(Environment.SpecialFolder.Windows),@"Microsoft.NET\Framework\v4.0.30319\csc.exe");
   assets=Join(Path.GetFullPath(args[1]),"assets");root=Path.GetFullPath(args[2]);browser=FindBrowser();
   if(!File.Exists(Join(assets,"studio.html"))||!File.Exists(Join(assets,"CursorSetup.cs")))throw new Exception("缺少 Skill 资源，请完整解压");
   if(args[0]=="doctor"){Console.WriteLine("Windows compiler="+File.Exists(compiler)+" browser="+(browser==null?"missing":Path.GetFileName(browser)));return browser==null?2:0;}
   bool onlyPromo=args[0]=="promo"; if(args[0]!="plan"&&args[0]!="build"&&!onlyPromo)throw new Exception("未知命令");
   var job=Json.Deserialize<Dictionary<string,object>>(Read(Join(root,"job.json")));
   var st=Json.Deserialize<Dictionary<string,object>>(Read(Join(assets,"styles.json")));
   foreach(var k in new[]{"character","skin","identity","prop"})if(!job.ContainsKey(k)||String.IsNullOrWhiteSpace(job[k] as string))throw new Exception("请补全 "+k);
   var ids=((System.Collections.IEnumerable)job["styles"]).Cast<object>().Select(x=>(int)x).Distinct().ToArray();
   int count=((System.Collections.IList)st["names"]).Count;
   if(ids.Length==0||ids.Any(i=>i<1||i>count))throw new Exception("画风须为 1 到 "+count+" 的编号");
   string title=job["character"]+" · "+job["skin"],name=Safe(title);
   if(!job.ContainsKey("motif"))job["motif"]="star";
   if(onlyPromo)job["promo"]=true;
   bool gallery=job.ContainsKey("promo")&&object.Equals(job["promo"],true);
   var list=new List<string>();var sets=new List<string>();
   if(args[0]=="build"||onlyPromo){
    if(browser==null)throw new Exception("找不到 Edge 或 Chrome，可改用 assets/studio.html");
    run=Join(root,(onlyPromo?"promo-":"run-")+Guid.NewGuid().ToString("N").Substring(0,8));Directory.CreateDirectory(run);Console.WriteLine("BUILD "+run);
   }

   foreach(var id in ids){
    int k=id-1;var label=((System.Collections.IList)st["names"])[k].ToString();string num=id.ToString("00");
    string input=Join(root,"input",num);
    if(args[0]=="plan"){
     string common=title+"\n"+job["identity"]+"\n"+((System.Collections.IList)st["symbols"])[k]+"\n优先遵守角色原本的发色、瞳色、毛色、服装和物种。分格图的神态与姿势以每格具体动作为准。\n";
     string design=st["pointer"].ToString();
     if(job.ContainsKey("pointer")){
      var ptr=(Dictionary<string,object>)job["pointer"];
      foreach(string a in new[]{"face","inlay","rim","mark"}){
       if(!ptr.ContainsKey(a)||String.IsNullOrWhiteSpace(ptr[a] as string))throw new Exception("请补全 pointer."+a);
       design=design.Replace("{{"+a+"}}",ptr[a].ToString());
      }
     }else throw new Exception("出图前请按参考图填写 pointer.face、inlay、rim、mark，见 references/production.md");
     string look=((System.Collections.IList)st["styles"])[k].ToString();
     string styled=common+design+"\n";
     Write(Join(input,"master.txt"),styled+((System.Collections.IList)st["styles"])[k]+"\n"+st["master"]);
     Write(Join(input,"F.txt"),title+"\n"+job["identity"]+"\n"+(id<=10?look:look.Split('。')[0]+"。")+"仅画角色，按每格动作改变表情。\n"+st["poses"].ToString().Replace("{{prop}}",job["prop"].ToString()));
     foreach(string t in new[]{"A","B"})Write(Join(input,t+".txt"),styled+(id<=10?look+"\n":"")+st["common"]+"\n"+st[t]);
     Console.WriteLine("PLAN "+input);continue;
    }
    string qa=Join(run,"qa",num),dest=Join(run,name,label);
    job["style"]=id;
    Render(job,input,dest,qa,Join(run,name+"-小红书宣传图",label));
    if(onlyPromo)continue;
    sets.Add(Read(Join(qa,"data.json")));
    string exe=Compile("一键安装","",dest);Compile("一键还原","RESTORE",dest);
    File.Copy(Join(assets,"使用说明.txt"),Join(dest,"使用说明.txt"));
    Call(exe,"--check",35);
    list.Add(Join(dest,"光标"));
   }
   if(args[0]=="plan")return 0;
   if(onlyPromo){
    var dest=Join(run,name+"-小红书宣传图");
    if(Directory.GetFiles(dest,"*.png",SearchOption.AllDirectories).Length!=3*ids.Length)throw new Exception("宣传图数量不符");
    Archive(dest,dest+".zip");Console.WriteLine("PASS PROMO "+3*ids.Length+" 张小红书宣传图 "+run);return 0;
   }
   string check=Compile("setup-test","TEST",Join(run,"qa"));
   Console.WriteLine(Call(check,Quote(Join(run,"qa"))+" "+String.Join(" ",list.Select(Quote)),120));
   foreach(var sub in list){var d=Path.GetDirectoryName(sub);Archive(d,Join(run,name+"-"+Path.GetFileName(d)+".zip"));}
   if(sets.Count>1){
    string page=Read(Join(assets,"preview.html")).Replace("{{title}}",System.Net.WebUtility.HtmlEncode(title)).Replace("/*payload*/","["+String.Join(",",sets).Replace("<","\\u003c")+"]");
    Write(Join(run,name,"光标试用.html"),page);Archive(Join(run,name),Join(run,name+"-合集.zip"));
   }
   if(gallery)Archive(Join(run,name+"-小红书宣传图"),Join(run,name+"-小红书宣传图.zip"));
   Console.WriteLine("PASS "+ids.Length*15+" 枚光标 "+run);return 0;
  }catch(Exception e){Console.Error.WriteLine("STOP "+e.Message);return 1;}
 }
}
