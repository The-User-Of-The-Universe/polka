using System;
using System.IO;
using System.Linq;

// Only compiled into SetupTest.exe. No Chrome registration is modified.
class Registry : IDisposable {
    public static Registry CurrentUser = new Registry();
    public string value;
    public Registry OpenSubKey(string key) { return value == null ? null : this; }
    public Registry CreateSubKey(string key) { return this; }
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
        Setup.Install(root,"test");
        string json = File.ReadAllText(file);
        if (Registry.CurrentUser.value!=file || !json.Contains(store) || json.Contains(local) ||
            !File.ReadAllBytes(exe).SequenceEqual(File.ReadAllBytes(Path.Combine(args[0],"PolkaExplorer.exe"))))
            throw new Exception("Fresh setup failed");
        File.WriteAllText(file,json.Replace(store,local));
        Setup.Install(root,"test");
        json=File.ReadAllText(file);
        if (!json.Contains(store) || !json.Contains(local)) throw new Exception("Repair failed");
        File.Delete(file);
        File.Delete(exe);
        Directory.Delete(Path.GetDirectoryName(exe));
        Directory.Delete(Path.Combine(root,"Polka"));
        Directory.Delete(root);
        Console.WriteLine("Fresh setup, payload and repair PASS");
    }
}
