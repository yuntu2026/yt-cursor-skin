using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using Microsoft.Win32;
using System.Windows.Forms;

internal static class CursorSetup {
    static readonly string[] Slots = "Arrow Help AppStarting Wait Crosshair IBeam NWPen No SizeNS SizeWE SizeNWSE SizeNESW SizeAll UpArrow Hand".Split(' ');
    const string Title = "yt · 角色光标";
    static readonly string Package = AppDomain.CurrentDomain.BaseDirectory;
    static string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"YT-Cursor-Skin","v1");
    static string Backup { get { return Path.Combine(Root,"original.dat"); } }
    class Entry {
        public RegistryValueKind Kind;
        public string Value;
        public Entry(RegistryValueKind kind,string value){ Kind=kind; Value=value; }
    }

    [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr LoadImage(IntPtr h,string file,uint type,int cx,int cy,uint flags);
    [DllImport("user32.dll")] static extern bool DestroyCursor(IntPtr cursor);
    [DllImport("user32.dll",SetLastError=true,CharSet=CharSet.Unicode)]
    static extern bool SystemParametersInfo(uint action,uint param,IntPtr data,uint flags);

#if TEST
    static Entry[] memory = new Entry[15];
    static bool failRefresh;
    static Entry[] Read(){return (Entry[])memory.Clone();}
    static void Write(Entry[] state) {
        memory=(Entry[])state.Clone();
        if(failRefresh){failRefresh=false;throw new IOException("Test refresh failure");}
    }
#else
    const string KeyPath=@"Control Panel\Cursors";
    static Entry[] Read(){
        var result=new Entry[Slots.Length];
        using(var key=Registry.CurrentUser.OpenSubKey(KeyPath,false)){
            if(key==null)throw new IOException("无法读取当前用户的光标设置。");
            for(int i=0;i<Slots.Length;i++){
                object v=key.GetValue(Slots[i],null,RegistryValueOptions.DoNotExpandEnvironmentNames);
                if(v==null) continue;
                var kind=key.GetValueKind(Slots[i]);
                if(kind!=RegistryValueKind.String && kind!=RegistryValueKind.ExpandString)
                    throw new IOException("原光标的设置类型无法备份，已停止。");
                result[i]=new Entry(kind,(string)v);
            }
        }
        return result;
    }
    static void Write(Entry[] state){
        using(var key=Registry.CurrentUser.OpenSubKey(KeyPath,true)){
            if(key==null)throw new IOException("无法写入当前用户的光标设置。");
            for(int i=0;i<Slots.Length;i++){
                if(state[i]==null) key.DeleteValue(Slots[i],false);
                else key.SetValue(Slots[i],state[i].Value,state[i].Kind);
            }
            key.Flush();
        }
        if(!SystemParametersInfo(0x0057,0,IntPtr.Zero,2))
            throw new IOException("Windows 未能刷新光标，错误码 "+Marshal.GetLastWin32Error());
    }
#endif
    static void Save(Entry[] entries){
        var lines=new List<string>();
        for(int i=0;i<Slots.Length;i++){
            var e=entries[i];
            lines.Add(Slots[i]+"|"+(e==null?"0|":((int)e.Kind).ToString()+"|"+Convert.ToBase64String(Encoding.UTF8.GetBytes(e.Value))));
        }
        string temp=Path.Combine(Root,Guid.NewGuid().ToString("N")+".tmp");
        File.WriteAllLines(temp,lines,Encoding.UTF8);
        File.Move(temp,Backup);
    }
    static Entry[] Load(){
        var lines=File.ReadAllLines(Backup,Encoding.UTF8);
        if(lines.Length!=Slots.Length)throw new IOException("备份不完整，已停止。");
        var result=new Entry[Slots.Length];
        for(int i=0;i<Slots.Length;i++){
            var cols=lines[i].Split('|');
            if(cols.Length!=3||cols[0]!=Slots[i])throw new IOException("备份顺序有误，已停止。");
            if(cols[1]=="0"&&cols[2]=="")continue;
            if(cols[1]!="1"&&cols[1]!="2")throw new IOException("不支持的备份类型。");
            result[i]=new Entry((RegistryValueKind)Int32.Parse(cols[1]),Encoding.UTF8.GetString(Convert.FromBase64String(cols[2])));
        }
        return result;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct IconData { public int icon,x,y; public IntPtr mask,color; }
    [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr h, out IconData info);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    static void CheckLocation(IntPtr cursor,int n,byte[] data,int pos){
        IconData info;
        if(!GetIconInfo(cursor,out info))throw new IOException("无法读取光标坐标。");
        try {
            if(info.icon!=0||data[pos]!=n||info.x!=data[pos+4]||info.y!=data[pos+6])
                throw new IOException("Windows 加载后的光标坐标不一致。");
        } finally {
            if(info.mask!=IntPtr.Zero)DeleteObject(info.mask);
            if(info.color!=IntPtr.Zero)DeleteObject(info.color);
        }
    }
    static string[] Check(string folder){
        var files=new string[15];
        for(int i=0;i<15;i++){
            string ext=(i>=1&&i<=4)?".ani":".cur";
            var matches=Directory.GetFiles(folder,(i+1).ToString("00")+"-*"+ext);
            if(matches.Length!=1||!String.Equals(Path.GetExtension(matches[0]),ext,StringComparison.OrdinalIgnoreCase))
                throw new IOException("第 "+(i+1)+" 枚光标缺失或重复，请完整解压。");
            byte[] data=File.ReadAllBytes(matches[0]);
            int start=0;
            if(ext==".ani")start=Encoding.ASCII.GetString(data,0,Math.Min(data.Length,256)).IndexOf("icon",StringComparison.Ordinal)+8;
            if((ext==".ani"&&start<8)||data.Length<start+70||data[start+2]!=2||data[start+4]!=4)
                throw new IOException("光标格式不正确，请重新解压。");
            int entry=start+6;
            foreach(int size in new int[]{32,48,64,96}){
                var h=LoadImage(IntPtr.Zero,matches[0],2,size,size,16);
                if(h==IntPtr.Zero)throw new IOException("Windows 无法读取 "+Path.GetFileName(matches[0]));
                try { CheckLocation(h,size,data,entry); } finally { DestroyCursor(h); }
                entry+=16;
            }
            files[i]=matches[0];
        }
        return files;
    }
    static void Archive(){
        File.Move(Backup,Path.Combine(Root,"restored-"+Guid.NewGuid().ToString("N")+".dat"));
    }
    static void Change(Entry[] next,Entry[] previous,bool first){
        try { Write(next); }
        catch(Exception error) {
            try { Write(previous); }
            catch(Exception failure){
                throw new IOException("切换及回滚均遇到问题，请保留备份并再运行一键还原。"+Backup+" "+failure.Message);
            }
            if(first)Archive();
            throw new IOException("这次更改已回滚。"+error.Message);
        }
    }
    static string Install(string folder){
        var source=Check(folder);
        string dest=Path.Combine(Root,"packs",Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dest);
        var next=new Entry[Slots.Length];
        for(int i=0;i<Slots.Length;i++){
            string file=Path.Combine(dest,(i+1).ToString("00")+"-"+Slots[i]+Path.GetExtension(source[i]));
            File.Copy(source[i],file,false);
            next[i]=new Entry(RegistryValueKind.String,file);
        }
        Check(dest);
        var previous=Read();
        bool first=!File.Exists(Backup);
        if(first) Save(previous);
        Load();
        Change(next,previous,first);
        return "已应用 15 枚光标。\n要恢复首次安装前的光标，请双击任意套装中的“一键还原”。";
    }
    static string Restore(){
        if(!File.Exists(Backup))return "没有待还原的备份，当前光标未改变。";
        var saved=Load();
        Change(saved,Read(),false);
        Archive();
        return "已还原首次安装前的 15 项光标设置。";
    }
#if TEST
    static void Assert(bool ok){if(!ok)throw new Exception("Self-test failed");}
    static int Main(string[] args){
        Root=Path.Combine(args[0],Guid.NewGuid().ToString("N"));Directory.CreateDirectory(Root);
        memory[0]=new Entry(RegistryValueKind.ExpandString,@"%SystemRoot%\Cursors\aero_arrow.cur");
        memory[3]=new Entry(RegistryValueKind.String,"");
        memory[8]=new Entry(RegistryValueKind.String,@"D:\自定义 皮肤\箭头.cur");
        var before=Read();
        Restore();Assert(!File.Exists(Backup));
        bool broken=false;try{Install(Root);}catch(IOException){broken=true;}Assert(broken&&!File.Exists(Backup));
        for(int n=1;n<args.Length;n++){
            Install(args[n]);
            for(int i=0;i<15;i++)Assert(File.Exists(memory[i].Value)&&Path.GetFileNameWithoutExtension(memory[i].Value).EndsWith(Slots[i]));
        }
        if(args.Length==2){
            string initial=memory[0].Value;
            Install(args[1]);
            Assert(initial!=memory[0].Value && File.Exists(memory[0].Value));
        }
        var latest=Read();failRefresh=true;bool failed=false;
        try{Restore();}catch(IOException){failed=true;}
        Assert(failed&&File.Exists(Backup)&&memory[0].Value==latest[0].Value);
        Restore();Restore();
        Assert(!File.Exists(Backup));
        for(int i=0;i<15;i++)Assert(before[i]==null?memory[i]==null:memory[i].Value==before[i].Value&&memory[i].Kind==before[i].Kind);
        failRefresh=true;failed=false;
        try{Install(args[1]);}catch(IOException){failed=true;}
        Assert(failed&&!File.Exists(Backup)&&memory[0].Value==before[0].Value);
        Console.WriteLine("PASS: simulated install, switching, restore, rollback, missing files and repeated restore.");
        return 0;
    }
#else
    [STAThread] static int Main(string[] args){
        bool check=args.Length==1&&args[0]=="--check";
        try{
            if(check){Check(Path.Combine(Package,"光标"));return 0;}
            if(args.Length!=0)return 2;
            Directory.CreateDirectory(Root);
            string msg;
            using(var mutex=File.Open(Path.Combine(Root,"switch.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
#if RESTORE
                msg=Restore();
#else
                msg=Install(Path.Combine(Package,"光标"));
#endif
            }
            MessageBox.Show(msg,Title,MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 0;
        }catch(Exception e){
            if(!check)MessageBox.Show(e.Message,Title,MessageBoxButtons.OK,MessageBoxIcon.Error);
            return 1;
        }
    }
#endif
}


