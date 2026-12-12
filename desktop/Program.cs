using Microsoft.Web.WebView2.WinForms;
using System.Drawing;
using System.Windows.Forms;

namespace StonePaperScissorsDesktop;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new GameWindow());
    }
}

internal sealed class GameWindow : Form
{
    private readonly WebView2 browser = new();
    private readonly Label loading = new()
    {
        Dock = DockStyle.Fill,
        Text = "STONE PAPER SCISSORS\r\n\r\nLOADING ARENA...",
        TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = Color.FromArgb(226, 245, 255),
        BackColor = Color.FromArgb(7, 13, 22),
        Font = new Font("Segoe UI", 18, FontStyle.Bold)
    };
    private const string GameUrl = "https://www.stone-paper-scissors.com/";

    public GameWindow()
    {
        Text = "Stone Paper Scissors";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(980, 680);
        Size = new Size(1440, 920);
        BackColor = Color.FromArgb(7, 13, 22);
        Icon = SystemIcons.Application;
        Controls.Add(browser);
        Controls.Add(loading);
        loading.BringToFront();
        Shown += async (_, _) => await StartGame();
    }

    private async Task StartGame()
    {
        try
        {
            await browser.EnsureCoreWebView2Async();
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.CoreWebView2.Settings.IsZoomControlEnabled = true;
            browser.NavigationCompleted += async (_, _) =>
            {
                loading.Visible = false;
                browser.Visible = true;
                await browser.CoreWebView2.ExecuteScriptAsync(
                    "(() => {" +
                    "if(document.getElementById('rps-desktop-polish')) return;" +
                    "const s=document.createElement('style'); s.id='rps-desktop-polish';" +
                    "s.textContent=" + System.Text.Json.JsonSerializer.Serialize(
                    "html,body{min-height:100%}body{padding-top:34px!important;padding-bottom:42px!important}" +
                    ".title{font-size:clamp(38px,4vw,58px)!important;margin:24px 0 26px!important;letter-spacing:.11em!important}" +
                    ".online-box,.computer-box{max-width:560px!important;padding:26px!important}" +
                    ".mode-switch{max-width:560px;width:100%}.move-row{gap:16px!important}" +
                    ".move-button{min-width:130px;min-height:100px}.ui-layer .card{max-width:560px}" +
                    "button,a{transition:transform .16s ease,filter .16s ease,box-shadow .16s ease!important}" +
                    "button:hover:not(:disabled),a:hover{filter:brightness(1.12)}" +
                    "@media(max-width:900px){body{padding:20px 14px 34px!important}.title{font-size:34px!important}}"
                    ) + ";document.head.appendChild(s);" +
                    "})();");
            };
            browser.CoreWebView2.NewWindowRequested += (_, e) =>
            {
                e.Handled = true;
                browser.CoreWebView2.Navigate(e.Uri);
            };
            browser.Source = new Uri(GameUrl);
        }
        catch (Exception ex)
        {
            loading.Text = "COULDN'T START THE GAME\r\n\r\nInstall or update Microsoft Edge WebView2 Runtime, then reopen the app.\r\n\r\n" + ex.Message;
        }
    }
}