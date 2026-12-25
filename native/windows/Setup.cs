using System;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
[assembly: System.Reflection.AssemblyVersion("1.1.2.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.1.2.0")]
[assembly: System.Reflection.AssemblyProduct("Polka Helper")]

class Setup {
    const string Host = "io.polka.explorer";
    const string Store = "chrome-extension://ddehfnejjmnjlnkchaghichgfbjejbap/";
    const string Title = "Polka Helper";
    class Manifest {
        public string name, type, path, description;
        public string[] allowed_origins;
    }

    static void Check(string path) {
        try {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Unexpected link: " + path);
        } catch (FileNotFoundException) {}
    }

    static void Write(string path, byte[] bytes) {
        string tmp = path + "." + Guid.NewGuid().ToString("N");
        using (var stream = new FileStream(tmp, FileMode.CreateNew))
            stream.Write(bytes, 0, bytes.Length);
        try {
            if (File.Exists(path)) File.Replace(tmp, path, null);
            else File.Move(tmp, path);
        } finally { File.Delete(tmp); }
    }

    internal static void Install(string root, string registryPath, string mozillaKey) {
        string folder = Path.Combine(root, "Polka");
        Check(folder);
        Directory.CreateDirectory(folder);
        folder = Path.Combine(folder, "Explorer");
        Check(folder);
        Directory.CreateDirectory(folder);
        string exe = Path.Combine(folder, "PolkaExplorer.exe");
        string file = Path.Combine(folder, Host + ".json");
        string mozFile = Path.Combine(folder, Host + ".firefox.json");
        Check(mozFile);
        using (var existing = Registry.CurrentUser.OpenSubKey(mozillaKey))
            if (existing != null && !String.Equals(existing.GetValue("") as string, mozFile, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Another Firefox installation is registered.");
        Check(file);
        Check(exe);
        using (var existing = Registry.CurrentUser.OpenSubKey(registryPath))
            if (existing != null && !String.Equals(existing.GetValue("") as string, file, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Another installation is registered.");
        var json = new JavaScriptSerializer();
        var origins = new List<string> { Store };
#if LOCAL
        origins.Add("chrome-extension://hnbnhlimahadkambldehnpcijleceedf/");
#endif
        if (File.Exists(file)) {
            var old = json.Deserialize<Manifest>(File.ReadAllText(file));
            if (old.name != Host || old.type != "stdio" || !String.Equals(old.path,exe,StringComparison.OrdinalIgnoreCase))
                throw new IOException("Unexpected helper configuration.");
            foreach (string origin in old.allowed_origins) {
                if (!Regex.IsMatch(origin, @"\Achrome-extension://[a-p]{32}/\z"))
                    throw new IOException("Unexpected extension ID.");
                if (!origins.Contains(origin)) origins.Add(origin);
            }
        }
        using (var input = typeof(Setup).Assembly.GetManifestResourceStream("PolkaExplorer.exe"))
        using (var buffer = new MemoryStream()) {
            input.CopyTo(buffer);
            Write(exe, buffer.ToArray());
        }
        var manifest = new Manifest { name=Host, type="stdio", path=exe,
            description="Open local folders and supported documents", allowed_origins=origins.ToArray() };
        Write(file, System.Text.Encoding.UTF8.GetBytes(json.Serialize(manifest)));
        var firefox = new { name=Host, type="stdio", path=exe, description=manifest.description,
            allowed_extensions=new [] { "polka@the-user-of-the-universe.github.io" } };
        Write(mozFile, System.Text.Encoding.UTF8.GetBytes(json.Serialize(firefox)));
        using (var key = Registry.CurrentUser.CreateSubKey(mozillaKey))
            key.SetValue("", mozFile);
        using (var key = Registry.CurrentUser.CreateSubKey(registryPath))
            key.SetValue("", file);
    }

    [STAThread]
    static void Main() {
        bool ru = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ru";
        string prompt = ru ? "Установить или обновить Polka Helper для работы с папками и документами из Полки в Chrome и Firefox? При перетаскивании с вашего разрешения помощник сверяет выделенные объекты в Проводнике. Только для текущего пользователя."
            : "Install or update Polka Helper for folders and documents in Polka for Chrome and Firefox? With your permission it matches dropped items against selections in Explorer. Current user only.";
#if LOCAL
        prompt += ru ? "\nВключая локальную версию разработчика." : "\nIncludes the local developer build.";
#endif
        if (MessageBox.Show(prompt, Title, MessageBoxButtons.OKCancel) != DialogResult.OK) return;
        try {
            Install(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                @"Software\Google\Chrome\NativeMessagingHosts\" + Host,
                @"Software\Mozilla\NativeMessagingHosts\" + Host);
            MessageBox.Show(ru ? "Готово. Вернитесь в настройки Полки." : "Installed. Return to Polka settings.", Title);
        } catch (Exception e) {
            MessageBox.Show(e.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
