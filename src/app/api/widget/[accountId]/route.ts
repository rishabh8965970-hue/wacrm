import { billingAdminClient } from '@/lib/billing/server';
import type { MarketingWidgetConfig } from '@/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ accountId: string }> },
) {
  const { accountId } = await context.params;
  if (!/^[0-9a-fA-F-]{36}$/.test(accountId)) {
    return new Response('/* invalid widget id */', {
      status: 400,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  try {
    const admin = billingAdminClient();
    const { data: acc } = await admin
      .from('accounts')
      .select('name, is_suspended, marketing_widget_config')
      .eq('id', accountId)
      .maybeSingle();

    const cfg = (acc?.marketing_widget_config ?? {}) as Partial<MarketingWidgetConfig>;
    const digits = (cfg.phone ?? '').replace(/[^\d]/g, '');

    if (!acc || acc.is_suspended || cfg.enabled === false || !digits) {
      return new Response('/* ChatStack WhatsApp widget disabled or phone not set */', {
        status: 200,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=60',
        },
      });
    }

    const safe = {
      phone: digits,
      businessName: cfg.businessName || acc.name || 'WhatsApp Support',
      welcomeTitle: cfg.welcomeTitle || 'Chat with us on WhatsApp',
      greetingText: cfg.greetingText || 'Hi! I would like to know more.',
      buttonLabel: cfg.buttonLabel || 'WhatsApp Chat',
      brandColor: /^#[0-9a-fA-F]{6}$/.test(cfg.brandColor ?? '')
        ? cfg.brandColor
        : '#25D366',
      position: cfg.position === 'left' ? 'left' : 'right',
    };

    const script = `(function(){
  if (window.__chatstackWaWidgetLoaded) return;
  window.__chatstackWaWidgetLoaded = true;
  var cfg = ${JSON.stringify(safe)};
  var side = cfg.position === 'left' ? 'left' : 'right';
  var root = document.createElement('div');
  root.id = 'chatstack-wa-widget';
  root.style.cssText = 'position:fixed;bottom:20px;' + side + ':20px;z-index:2147483000;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;';

  var box = document.createElement('div');
  box.style.cssText = 'display:none;width:310px;max-width:calc(100vw - 32px);margin-bottom:12px;border-radius:16px;overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,0.28);background:#111b21;color:#e9edef;border:1px solid rgba(255,255,255,0.1);';

  var header = document.createElement('div');
  header.style.cssText = 'padding:14px 16px;background:' + cfg.brandColor + ';color:#0b141a;display:flex;align-items:center;justify-content:space-between;';
  var hText = document.createElement('div');
  var hTitle = document.createElement('div');
  hTitle.textContent = cfg.businessName;
  hTitle.style.cssText = 'font-weight:700;font-size:14px;line-height:1.2;';
  var hSub = document.createElement('div');
  hSub.textContent = cfg.welcomeTitle;
  hSub.style.cssText = 'font-size:11px;opacity:0.85;margin-top:2px;';
  hText.appendChild(hTitle);
  hText.appendChild(hSub);
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.style.cssText = 'background:transparent;border:none;color:#0b141a;font-size:20px;line-height:1;cursor:pointer;padding:0 4px;';
  header.appendChild(hText);
  header.appendChild(closeBtn);

  var body = document.createElement('div');
  body.style.cssText = 'padding:14px;background:#0b141a;';
  var input = document.createElement('textarea');
  input.rows = 3;
  input.value = cfg.greetingText;
  input.style.cssText = 'width:100%;box-sizing:border-box;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:#202c33;color:#e9edef;padding:10px;font-size:13px;resize:none;outline:none;font-family:inherit;';
  var sendBtn = document.createElement('button');
  sendBtn.type = 'button';
  sendBtn.textContent = 'Start WhatsApp Chat →';
  sendBtn.style.cssText = 'margin-top:10px;width:100%;border:none;border-radius:10px;padding:10px 14px;background:' + cfg.brandColor + ';color:#0b141a;font-weight:700;font-size:13px;cursor:pointer;';
  body.appendChild(input);
  body.appendChild(sendBtn);

  box.appendChild(header);
  box.appendChild(body);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText = 'display:inline-flex;align-items:center;gap:8px;border:none;border-radius:9999px;padding:12px 18px;background:' + cfg.brandColor + ';color:#0b141a;font-weight:700;font-size:14px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.28);';
  btn.textContent = cfg.buttonLabel;

  var open = false;
  btn.onclick = function(){ open = !open; box.style.display = open ? 'block' : 'none'; };
  closeBtn.onclick = function(){ open = false; box.style.display = 'none'; };
  sendBtn.onclick = function(){
    var msg = encodeURIComponent((input.value || cfg.greetingText || '').trim());
    var url = 'https://wa.me/' + cfg.phone + (msg ? '?text=' + msg : '');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  root.appendChild(box);
  root.appendChild(btn);
  document.body.appendChild(root);
})();`;

    return new Response(script, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch (err) {
    console.error('[api/widget] failed:', err);
    return new Response('/* ChatStack widget unavailable */', {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
}
