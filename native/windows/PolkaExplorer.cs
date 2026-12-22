using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Text.RegularExpressions;

// One request per chrome.runtime.sendNativeMessage. No shell or user-supplied command.
internal static class PolkaExplorer
{
    static string LocalFolder(string input)
    {
        if (String.IsNullOrEmpty(input) || input.Length > 259 ||
            !Regex.IsMatch(input, @"^[A-Za-z]:\\") ||
            new DriveInfo(input.Substring(0, 3)).DriveType != DriveType.Fixed)
            return null;
        string path = input.Substring(0, 3);
        string tail = input.Substring(3).TrimEnd('\\');
        if (tail.Length > 0)
        {
            foreach (var part in tail.Split('\\'))
            {
                if (part.Length == 0 || part.EndsWith(".") || part.EndsWith(" ") ||
                    part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
                    Regex.IsMatch(part, @"^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)", RegexOptions.IgnoreCase))
                    return null;
                path = Path.Combine(path, part);
                var attr = File.GetAttributes(path);
                if ((attr & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != FileAttributes.Directory)
                    return null;
            }
        }
        return Directory.Exists(path) ? path : null;
    }

    static bool Handle()
    {
        using (var reader = new BinaryReader(Console.OpenStandardInput()))
        {
            int size = reader.ReadInt32();
            if (size <= 0 || size > 4096) return false;
            var bytes = reader.ReadBytes(size);
            if (bytes.Length != size) return false;
            var request = new JavaScriptSerializer { MaxJsonLength = 4096, RecursionLimit = 3 }
                .Deserialize<Dictionary<string,string>>(new UTF8Encoding(false,true).GetString(bytes));
            if (request["action"] == "ping") return request.Count == 1;
            if (request["action"] != "open" || request.Count != 2) return false;
            var path = LocalFolder(request["path"]);
            if (path == null) return false;
            var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            // Avoid a trailing backslash before the closing quote for drive roots.
            if (path.Length == 3) path += ".";
            using (var process = Process.Start(new ProcessStartInfo {
                FileName = Path.Combine(windows,"explorer.exe"),
                Arguments = "\"" + path + "\"",
                WorkingDirectory = windows,
                UseShellExecute = false
            })) return process != null;
        }
    }

    static void Main()
    {
        bool ok = false;
        try { ok = Handle(); } catch (Exception) { }
        var reply = Encoding.UTF8.GetBytes(ok ? "{\"ok\":true}" : "{\"ok\":false}");
        using (var writer = new BinaryWriter(Console.OpenStandardOutput()))
        {
            writer.Write(reply.Length);
            writer.Write(reply);
        }
    }
}
