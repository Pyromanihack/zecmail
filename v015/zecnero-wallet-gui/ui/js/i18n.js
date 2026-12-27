/* ZecMail UI locale only. No network requests and no wallet storage. */
(function () {
  'use strict';
  const catalog = window.ZecMailLocaleCatalog;
  const key = 'zecmail.ui.locale.v1';
  const extended = ['fr','ja','it','de'];
  const locales = ['en', 'zh-CN', 'ko', ...extended];
  const regional = {en:'en-US', 'zh-CN':'zh-CN', ko:'ko-KR', fr:'fr-FR', ja:'ja-JP', it:'it-IT', de:'de-DE'};
  const extra = window.ZecLangExtra || Object.create(null);
  let lang = 'en';
  try { const saved = localStorage.getItem(key); if (locales.includes(saved)) lang = saved; } catch (_) {}
  const originalTitle = document.title;
  const normalize = s => s.trim().replace(/\s+/g, ' ');
  function t(value) {
    if (typeof value !== 'string' || lang === 'en') return value;
    const core = value.trim();
    if (!core) return value;
    const i = extended.indexOf(lang);
    const source = i < 0 ? catalog : extra;
    const k = Object.prototype.hasOwnProperty.call(source, core) ? core : normalize(core);
    if (!Object.prototype.hasOwnProperty.call(source, k)) return value;
    const translation = source[k][i < 0 ? (lang === 'zh-CN' ? 0 : 1) : i];
    if (typeof translation !== 'string' || !translation.trim()) return value;
    return value.slice(0, value.indexOf(core)) + translation + value.slice(value.indexOf(core) + core.length);
  }
  // Only called for application-owned messages and display fields.
  // Unknown backend errors remain intact, rather than being hidden or guessed.
  function display(value) {
    if (typeof value !== 'string' || !value) return value;
    if (value === 'Atomic funding note unavailable' || value === 'Atomic funding unavailable') {
      return t('The original V2 funding note is unavailable. Sync the wallet that reserved the order. A note already spent in an older wallet cannot be restored. Never pay the seller directly.');
    }
    if (/^Preview is stale: (?:a shielded note (?:was spent or )?is no longer spendable|an Orchard note is no longer spendable); preview again$/i.test(value)) {
      return t('The funds for this preview are no longer available. Sync and review again. V2 reservations can protect entire Orchard notes.');
    }
    // Keep captured amounts, heights and addresses as supplied by the wallet.
    const choose = (zh, ko, fr, ja, it, de) => ({'zh-CN':zh, ko, fr, ja, it, de})[lang] ?? value;
    const funds = value.match(/^Not enough spendable funds: this needs ([\d.,]+) ZMR including the fee, ([\d.,]+) ZMR is spendable\.$/);
    if (funds) {
      const detail = choose(
        '可用余额不足。含手续费需要 ' + funds[1] + ' ZMR，可用 ' + funds[2] + ' ZMR。',
        '사용 가능 잔액이 부족합니다. 수수료 포함 ' + funds[1] + ' ZMR이 필요하며 ' + funds[2] + ' ZMR을 사용할 수 있습니다.',
        `Solde disponible insuffisant. Frais compris, il faut ${funds[1]} ZMR. Vous disposez de ${funds[2]} ZMR.`,
        `利用可能残高が不足しています。手数料込みで ${funds[1]} ZMR が必要です。利用可能額は ${funds[2]} ZMR です。`,
        `Saldo insufficiente. Servono ${funds[1]} ZMR incluse le commissioni. Puoi spendere ${funds[2]} ZMR.`,
        `Nicht genug verfügbares Guthaben. Inklusive Gebühr sind ${funds[1]} ZMR nötig. Verfügbar sind ${funds[2]} ZMR.`
      );
      return detail + ' ' + t('Any funds protected for V2 orders are excluded. Check available funds in the wallet overview.');
    }
    if (lang === 'en') return value.replace(/^Broadcast outcome requires verification\. Do not resend\.Transaction expiry height:(\d+)$/, 'Broadcast outcome requires verification. Do not resend. Transaction expiry height: $1');
    const exact = t(value);
    if (exact !== value) return exact;
    let m;
    if ((m = value.match(/^Use a passphrase of at least (\d+) characters\.$/))) return choose(
      `钱包密码至少需要 ${m[1]} 个字符。`, `지갑 암호는 최소 ${m[1]}자여야 합니다.`,
      `Utilisez un mot de passe d’au moins ${m[1]} caractères.`,
      `パスワードは ${m[1]} 文字以上で設定してください。`,
      `Usa una password di almeno ${m[1]} caratteri.`,
      `Verwende ein Passwort mit mindestens ${m[1]} Zeichen.`
    );
    if ((m = value.match(/^Amount is too small to send; the minimum is ([\d.,]+) ZMR\.$/))) return choose(
      `金额过小，最低为 ${m[1]} ZMR。`, `금액이 너무 적습니다. 최소 ${m[1]} ZMR입니다.`,
      `Montant trop faible. Le minimum est de ${m[1]} ZMR.`,
      `送金額が少なすぎます。最低額は ${m[1]} ZMR です。`,
      `Importo troppo basso. Il minimo è ${m[1]} ZMR.`,
      `Betrag zu gering. Der Mindestbetrag ist ${m[1]} ZMR.`
    );
    if ((m = value.match(/^The fee would be ([\d.,]+) ZMR, above the ([\d.,]+) ZMR safety cap\. Nothing was sent\.$/))) return choose(
      `手续费 ${m[1]} ZMR 超过安全上限 ${m[2]} ZMR。未发送任何交易。`, `수수료 ${m[1]} ZMR가 안전 한도 ${m[2]} ZMR를 초과합니다. 전송되지 않았습니다.`,
      `Les frais de ${m[1]} ZMR dépassent le plafond de sécurité de ${m[2]} ZMR. Rien n’a été envoyé.`,
      `手数料 ${m[1]} ZMR は安全上限の ${m[2]} ZMR を超えます。何も送信されていません。`,
      `La commissione di ${m[1]} ZMR supera il limite di sicurezza di ${m[2]} ZMR. Nessun invio effettuato.`,
      `Die Gebühr von ${m[1]} ZMR übersteigt die Sicherheitsgrenze von ${m[2]} ZMR. Nichts gesendet.`
    );
    if ((m = value.match(/^Broadcast outcome requires verification\. Do not resend\.\s*Transaction expiry height:\s*(\d+)$/))) return choose(
      `广播结果需要核查，请勿重复发送。交易截止高度：${m[1]}`, `브로드캐스트 결과를 확인해야 합니다. 다시 보내지 마세요. 거래 만료 높이: ${m[1]}`,
      `Diffusion à vérifier. Ne renvoyez rien. Hauteur d’expiration de la transaction : ${m[1]}`,
      `配信結果の確認が必要です。再送しないでください。取引の有効期限ブロック高：${m[1]}`,
      `Esito della trasmissione da verificare. Non reinviare. Altezza di scadenza della transazione: ${m[1]}`,
      `Übertragungsergebnis prüfen. Nicht erneut senden. Ablaufhöhe der Transaktion: ${m[1]}`
    );
    if ((m = value.match(/^(Synced|Syncing|Scanning your wallet|Waiting for peers) · block ([\d,]+)(?: of ([\d,]+))?$/))) {
      const labels = choose(
        ['已同步','节点同步中','正在扫描钱包','等待节点连接'],
        ['동기화 완료','동기화 중','지갑 스캔 중','피어 대기 중'],
        ['Synchronisé','Synchronisation','Analyse du portefeuille','En attente de pairs'],
        ['同期済み','同期中','ウォレットをスキャン中','ピア接続待ち'],
        ['Sincronizzato','Sincronizzazione','Scansione portafoglio','In attesa di peer'],
        ['Synchronisiert','Synchronisierung','Wallet-Scan','Warte auf Peers']
      );
      const block = choose('区块 ', '블록 ', 'bloc ', 'ブロック ', 'blocco ', 'Block ');
      return labels[['Synced','Syncing','Scanning your wallet','Waiting for peers'].indexOf(m[1])] + ' · ' + block + m[2] + (m[3] ? ' / ' + m[3] : '');
    }
    if ((m = value.match(/^(\d+) peers?$/))) {
      const one = m[1] === '1';
      return m[1] + choose(' 个节点连接', '개 피어', one ? ' pair' : ' pairs', ' ピア', ' peer', one ? ' Peer' : ' Peers');
    }
    if ((m = value.match(/^((?:Public|Your|Custom) node) · (\d+ peers?)$/))) return t(m[1]) + ' · ' + display(m[2]);
    if ((m = value.match(/^The node is on ([\w-]+)$/))) return choose(
      '节点网络：' + m[1], '노드 네트워크: ' + m[1],
      `Nœud sur le réseau ${m[1]}`,
      `ノードのネットワーク：${m[1]}`,
      `Rete del nodo: ${m[1]}`,
      `Netzwerk des Knotens: ${m[1]}`
    );
    if ((m = value.match(/^Still scanning: shown as of block ([\d,]+) of ([\d,]+)\. Newer transactions appear as the scan reaches them\.$/))) return choose(
      `正在扫描：当前显示至区块 ${m[1]} / ${m[2]}。后续交易将在扫描到达后显示。`, `스캔 중: 블록 ${m[1]} / ${m[2]}까지 표시합니다. 이후 거래는 스캔이 도달하면 표시됩니다.`,
      `Analyse en cours jusqu’au bloc ${m[1]} sur ${m[2]}. Les transactions suivantes apparaîtront au fil de l’analyse.`,
      `スキャン中です。ブロック ${m[1]} / ${m[2]} まで表示しています。以降の取引もスキャンが進むと表示されます。`,
      `Scansione in corso. Dati fino al blocco ${m[1]} di ${m[2]}. Le transazioni successive appariranno durante la scansione.`,
      `Scan läuft. Stand bei Block ${m[1]} von ${m[2]}. Neuere Transaktionen erscheinen im weiteren Verlauf des Scans.`
    );
    if ((m = value.match(/^Still scanning \(node at block ([\d,]+)\)\. Shown: what the wallet knows so far\.$/))) return choose(
      `正在扫描（节点高度 ${m[1]}）。仅显示钱包当前已知的数据。`, `스캔 중(노드 블록 ${m[1]}). 지갑에서 현재 확인한 정보만 표시합니다.`,
      `Analyse en cours (nœud au bloc ${m[1]}). Seules les données déjà connues du portefeuille sont affichées.`,
      `スキャン中（ノードのブロック高 ${m[1]}）。ウォレットが取得済みの情報のみ表示しています。`,
      `Scansione in corso (nodo al blocco ${m[1]}). Sono visibili solo i dati già noti al portafoglio.`,
      `Scan läuft (Knoten bei Block ${m[1]}). Angezeigt werden die bisher bekannten Wallet-Daten.`
    );
    if ((m = value.match(/^([\d.,]+ ZMR) pending$/))) return choose(
      m[1] + ' 待确认', m[1] + ' 확인 대기',
      `${m[1]} en attente`,
      `${m[1]} 承認待ち`,
      `${m[1]} in attesa`,
      `${m[1]} ausstehend`
    );
    if ((m = value.match(/^Block reward(, #[\d,]+)?$/))) return t('Block reward') + (m[1] || '');
    if ((m = value.match(/^Sent to (.+)$/))) return choose(
      '发送至 ' + m[1], '전송 대상: ' + m[1],
      `Envoyé à ${m[1]}`,
      `送信先：${m[1]}`,
      `Inviato a ${m[1]}`,
      `Gesendet an ${m[1]}`
    );
    if ((m = value.match(/^Rescanning from block ([\d,]+)\. The status at the bottom left shows the progress\.$/))) return choose(
      `从区块 ${m[1]} 重新扫描。左下角状态显示进度。`, `블록 ${m[1]}부터 다시 스캔합니다. 왼쪽 아래 상태에 진행률이 표시됩니다.`,
      `Nouvelle analyse à partir du bloc ${m[1]}. Suivez la progression en bas à gauche.`,
      `ブロック ${m[1]} から再スキャン中です。左下に進捗が表示されます。`,
      `Nuova scansione dal blocco ${m[1]}. Controlla i progressi in basso a sinistra.`,
      `Erneuter Scan ab Block ${m[1]}. Der Fortschritt steht unten links.`
    );
    if ((m = value.match(/^Could not reach the node\. (.+)$/))) return choose(
      '无法连接节点。' + m[1], '노드에 연결할 수 없습니다. ' + m[1],
      `Impossible de joindre le nœud. ${m[1]}`,
      `ノードに接続できません。${m[1]}`,
      `Impossibile raggiungere il nodo. ${m[1]}`,
      `Knoten nicht erreichbar. ${m[1]}`
    );
    if ((m = value.match(/^The node did not confirm the payment\. (.+)$/))) {
      const reason = display(m[1]);
      return choose(
        '节点未确认付款。' + reason, '노드가 결제를 확인하지 않았습니다. ' + reason,
        `Le nœud n’a pas confirmé le paiement. ${reason}`,
        `ノードが支払いを承認していません。${reason}`,
        `Il nodo non ha confermato il pagamento. ${reason}`,
        `Der Knoten hat die Zahlung nicht bestätigt. ${reason}`
      );
    }
    if ((m = value.match(/^Connected to (.+)$/))) return choose(
      '已连接：' + m[1], '연결됨: ' + m[1],
      `Connecté à ${m[1]}`,
      `接続先：${m[1]}`,
      `Connesso a ${m[1]}`,
      `Verbunden mit ${m[1]}`
    );
    return value;
  }
  function staticText(s) { return t(s); }
  // A fee probe returns amounts with a ticker. Preview amounts can be bare
  // decimal strings. Keep all eight digits exactly as the wallet sent them.
  function zmrAmount(value) {
    const text = String(value);
    return /^\d+(?:\.\d+)?$/.test(text) ? text + ' ZMR' : text;
  }
  function syncControls() {
    document.documentElement.lang = lang;
    document.title = t(originalTitle);
    document.querySelectorAll('[data-zecmail-language]').forEach(el => { el.value = lang; });
  }
  // Only run before any application JS renders wallet data or messages.
  function initialStatic(root) {
    for (const n of Array.from(root.childNodes)) {
      if (n.nodeType === 3) { n.nodeValue = staticText(n.nodeValue); continue; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE)$/.test(n.tagName)) continue;
      for (const name of ['placeholder','title','aria-label','alt']) {
        if (n.hasAttribute(name)) n.setAttribute(name, staticText(n.getAttribute(name)));
      }
      initialStatic(n);
    }
  }
  window.ZecI18n = Object.freeze({t,display,staticText,syncControls,zmrAmount,locale:()=>regional[lang]});
  initialStatic(document.body);
  syncControls();
  document.addEventListener('change', e => {
    if (!e.target.matches('[data-zecmail-language]') || !locales.includes(e.target.value)) return;
    const selected = e.target.value;
    if (e.target.id === 'mail-language') {
      const note = document.getElementById('mail-language-note');
      const dirty = ['mail-to','mail-subject','mail-body','contact-card','contact-fingerprint','identity-alias'].some(id => {
        const el = document.getElementById(id);
        return el && el.value.trim();
      });
      const busy = ['mail-fee-preview','contact-import','identity-create','mail-lock'].some(id => {
        const el = document.getElementById(id);
        return el && el.disabled;
      });
      if (dirty || busy || !document.querySelector('#inbox-open[aria-current="page"]') ||
          !window.zecmailCanChangeLanguage || !window.zecmailCanChangeLanguage()) {
        note.hidden = false;
        note.textContent = { 'zh-CN':'请先完成待处理操作、清空未完成的表单并返回收件箱。',ko:'진행 중인 작업을 완료하고 미완성 양식을 비운 뒤 받은편지함으로 돌아가세요.'}[lang] || t('Finish pending operations, clear unfinished forms and return to Inbox before changing language.');
        syncControls();
        return;
      }
      try {
        localStorage.setItem(key, selected);
        if (localStorage.getItem(key) !== selected) throw new Error('Locale not saved');
      } catch (_) {
        note.hidden = false;
        note.textContent = { 'zh-CN':'无法保存语言设置。',ko:'언어 설정을 저장할 수 없습니다.'}[lang] || t('Could not save language preference.');
        syncControls();
        return;
      }
      location.reload();
      return;
    }
    lang = selected;
    try { localStorage.setItem(key, lang); } catch (_) {}
    syncControls();
    window.dispatchEvent(new Event('zecmail-language-change'));
  });
})();
