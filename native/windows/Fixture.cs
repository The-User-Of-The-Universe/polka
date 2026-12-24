using System;
using System.IO;
using System.Linq;

// Only compiled into SetupTest.exe. No Chrome registration is modified.
class Registry : IDisposable {
    public static Registry CurrentUser = new Registry();
    public static Registry Firefox = new Registry();
    public string value;
    public Registry OpenSubKey(string key) { var item=CreateSubKey(key); return item.value == null ? null : item; }
    public Registry CreateSubKey(string key) { return key=="mozilla" ? Firefox : this; }
    public string GetValue(string key) { return value; }
    public void SetValue(string key, string data) { value=data; }
    public void Dispose() {}
}
class Fixture {
    static void Main(string[] args) {
        string root = Directory.CreateDirectory(Path.Combine(args[0],Guid.NewGuid().ToString("N"))).FullName;
        string file = Path.Combine(root,@"Polka\Explorer\io.polka.explorer.json");
        string exe = Path.Combine(root,@"Polka\Explorer\PolkaExplorer.exe");
        string store = "chrome-extension://ddehfnejjmnjlnkchaghichgfbjejbap/";
        string local = "chrome-extension://hnbnhlimahadkambldehnpcijleceedf/";
        Setup.Install(root,"test","mozilla");
        string json = File.ReadAllText(file);
        if (Registry.CurrentUser.value!=file || !json.Contains(store) || json.Contains(local) ||
            !File.ReadAllBytes(exe).SequenceEqual(File.ReadAllBytes(Path.Combine(args[0],"PolkaExplorer.exe"))))
            throw new Exception("Fresh setup failed");
        File.WriteAllText(file,json.Replace(store,local));
        Setup.Install(root,"test","mozilla");
        json=File.ReadAllText(file);
        if (!json.Contains(store) || !json.Contains(local)) throw new Exception("Repair failed");
        string mozFile=Path.Combine(root,@"Polka\Explorer\io.polka.explorer.firefox.json");
        string moz=File.ReadAllText(mozFile);
        if (Registry.Firefox.value!=mozFile || !moz.Contains("\"allowed_extensions\":[\"polka@the-user-of-the-universe.github.io\"]") ||
            moz.Contains("allowed_origins") || !moz.Contains(exe.Replace("\\","\\\\"))) throw new Exception("Firefox failed");
        Registry.Firefox.value="foreign";
        try { Setup.Install(root,"test","mozilla"); throw new Exception("Foreign registration overwritten"); }
        catch (IOException) {}
        File.Delete(mozFile);
        File.Delete(file);
        File.Delete(exe);
        Directory.Delete(Path.GetDirectoryName(exe));
        Directory.Delete(Path.Combine(root,"Polka"));
        Directory.Delete(root);
        Console.WriteLine("Fresh setup, payload and repair PASS");
    }
}
