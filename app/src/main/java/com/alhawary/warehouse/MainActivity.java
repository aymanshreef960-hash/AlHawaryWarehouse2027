package com.alhawary.warehouse;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final int CREATE_BACKUP = 4101, OPEN_BACKUP = 4102;
    private WebView webView;
    private String pendingBackup, pendingBackupDate;
    private ValueCallback<Uri[]> fileCallback;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.addJavascriptInterface(new BackupBridge(), "Android");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("application/json");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json","text/json","application/octet-stream"});
                startActivityForResult(i, OPEN_BACKUP); return true;
            }
        });
        webView.setWebViewClient(new WebViewClient());
        setContentView(webView); webView.loadUrl("file:///android_asset/index.html");
    }

    private class BackupBridge {
        @JavascriptInterface public void downloadBackup(String json, String date) {
            runOnUiThread(() -> {
                pendingBackup=json; pendingBackupDate=date;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json"); i.putExtra(Intent.EXTRA_TITLE,"AlHawary-Warehouse-Backup.json");
                startActivityForResult(i,CREATE_BACKUP);
            });
        }
        @JavascriptInterface public void shareHtmlAsPdf(String html,String name,String message) {
            runOnUiThread(() -> makePdfAndShare(html,name,message));
        }
    }

    private void makePdfAndShare(String html,String name,String message) {
        WebView v=new WebView(this);
        v.setBackgroundColor(android.graphics.Color.WHITE);
        v.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view,String url) {
                view.post(() -> {
                    try {
                        int w=794, pageH=1122;
                        view.measure(View.MeasureSpec.makeMeasureSpec(w,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(0,View.MeasureSpec.UNSPECIFIED));
                        int h=Math.max(view.getMeasuredHeight(),pageH); view.layout(0,0,w,h);
                        PdfDocument pdf=new PdfDocument();
                        int count=(int)Math.ceil(h/(double)pageH);
                        for(int n=0;n<count;n++){
                            PdfDocument.Page p=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,n+1).create());
                            Canvas c=p.getCanvas(); c.save(); c.scale(595f/w,595f/w); c.translate(0,-n*pageH); view.draw(c); c.restore(); pdf.finishPage(p);
                        }
                        File dir=new File(getCacheDir(),"shared_docs"); if(!dir.exists())dir.mkdirs();
                        String safe=(name==null?"AlHawary-Report":name).replaceAll("[^A-Za-z0-9_-]","_");
                        File file=new File(dir,safe+".pdf");
                        try(FileOutputStream out=new FileOutputStream(file)){pdf.writeTo(out);} pdf.close();
                        Uri uri=FileProvider.getUriForFile(MainActivity.this,getPackageName()+".fileprovider",file);
                        Intent send=new Intent(Intent.ACTION_SEND); send.setType("application/pdf");
                        send.putExtra(Intent.EXTRA_STREAM,uri); send.putExtra(Intent.EXTRA_TEXT,message==null?"تقرير من مخزن الهواري":message);
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(send,"مشاركة تقرير PDF"));
                    } catch(Exception e){Toast.makeText(MainActivity.this,"تعذر إنشاء أو مشاركة PDF",Toast.LENGTH_LONG).show();}
                    finally{view.destroy();}
                });
            }
        });
        v.loadDataWithBaseURL("file:///android_asset/",html,"text/html","UTF-8",null);
    }

    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode==OPEN_BACKUP && fileCallback!=null){
            Uri[] result=resultCode==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null;
            fileCallback.onReceiveValue(result); fileCallback=null; return;
        }
        if(requestCode==CREATE_BACKUP){
            if(resultCode==RESULT_OK&&data!=null&&data.getData()!=null&&pendingBackup!=null){
                try(OutputStream out=getContentResolver().openOutputStream(data.getData())){
                    if(out==null)throw new IllegalStateException();
                    out.write(pendingBackup.getBytes(StandardCharsets.UTF_8)); out.flush();
                    String stamp=pendingBackupDate==null?"":pendingBackupDate.replace("'","");
                    webView.evaluateJavascript("localStorage.setItem('alhawary_warehouse_2027_last_backup','"+stamp+"');document.getElementById('backupStatus').textContent='تم حفظ النسخة الاحتياطية: '+new Date('"+stamp+"').toLocaleString('ar-EG');",null);
                }catch(Exception e){Toast.makeText(this,"تعذر حفظ النسخة الاحتياطية",Toast.LENGTH_LONG).show();}
            }
            pendingBackup=null; pendingBackupDate=null;
        }
    }
    @Override public void onBackPressed(){if(webView!=null&&webView.canGoBack())webView.goBack();else super.onBackPressed();}
}