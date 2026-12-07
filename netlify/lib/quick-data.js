/*
  netlify/lib/quick-data.js
  =========================
  The scenario bank and marking rules for the QUICK RESPONSE version of the
  simulator (quick.html). No AI model is used here. Every ticket is built from
  the templates in this file, and every answer is marked by the rules in this
  file. That makes the exercise free to run, fast, and the same every time.

  HOW IT FITS TOGETHER
  --------------------
  1. buildSession(seed, level) builds one incident from a number called a
     "seed". The same seed always builds the same incident.
  2. The browser gets the PUBLIC part (ticket and answer options). It never
     gets the answer key.
  3. When the student submits, the function builds the same session again from
     the seed and calls mark() to compare the answers with the key.

  PEOPLE AND TOOLS (kept the same in every scenario)
  --------------------------------------------------
  L1   = Service Desk Analyst (the student).
  L2   = Senior Technician.
  CIRT = Cyber Incident Response Team (decides business-level actions and
         makes the external reports).

  EDITING THIS FILE
  -----------------
  - To add an incident, copy one object in SCENARIOS and change the text.
  - The threat side (attacker IP addresses, web links, file hashes) comes only
    from the IOC bank below. Do not invent new ones.
  - The victim side stays fictional: .example and .invalid domains only.
*/

"use strict";

/* ------------------------------------------------------------------ */
/* LEVELS                                                              */
/* ------------------------------------------------------------------ */
var LEVELS = {
  BSBXCS302: {
    code: "BSBXCS302",
    name: "Identify and report online security threats",
    blurb: "A clear ticket with the key evidence labelled for you."
  },
  ICTCYS406: {
    code: "ICTCYS406",
    name: "Respond to cyber security incidents",
    blurb: "A raw ticket with logs and noise. You find the key evidence."
  }
};

/* ------------------------------------------------------------------ */
/* IOC BANK (real attacker indicators, victim side is fictional)       */
/* ------------------------------------------------------------------ */
var IP_BANK = [
  "207.175.6.60", "102.216.240.61", "193.32.209.253", "216.73.216.192",
  "94.180.250.11", "69.5.169.191", "69.5.169.12", "194.163.139.224"
];

/* Web links are always shown "defanged" so nobody clicks one by accident. */
var URL_BANK = [
  "hxxps://ylccwf.jamjahani[.]games/",
  "hxxps://enkkxbi.n1betiran[.]com/",
  "hxxps://ybyvozc.jamjahani[.]vip/",
  "hxxps://dbnnsjv.mangobetfarsi[.]com/",
  "hxxps://npawoli.jamjahani[.]world/",
  "hxxps://hetljl.jamjahani[.]football/"
];

var HASH_BANK = [
  { file: "Swift_Copy.exe",   sha256: "7fb6c98ca53f923a574275d1fda1b5bd4f8cf1d30b32042f5fe8bf821be9d9dc" },
  { file: "DHL_AWB.exe",      sha256: "ac3e120197091d544f8e462bc2338c88545d511e6d29a680b17b9cbf3469ecff" },
  { file: "Invoice_Apr.exe",  sha256: "8eab4eb2c9edaccf55d9d5f64f210638a7826c262b44772c5b6e37a77d1e61a6" },
  { file: "Remittance.exe",   sha256: "4c1054acde08d0fee9b5f38982b0a934bd94e37f8bafd6b5b8dec76f60442f2f" }
];

/* ------------------------------------------------------------------ */
/* CLIENTS AND STAFF                                                   */
/* ------------------------------------------------------------------ */
var CLIENTS = [
  { name: "Chempro Solutions", short: "CPS", domain: "chempro.example",
    context: "agricultural chemical supplier in Busselton", contact: "Olivia Harris (Office Manager)",
    records: "customer trade accounts and credit applications", supplier: "Westcoast Packaging" },
  { name: "Crawford & Palmer Legal", short: "CPL", domain: "crawfordpalmer.example",
    context: "law firm in Bunbury", contact: "Noah Patterson (Principal Lawyer)",
    records: "client identity documents and matter files", supplier: "Southern Court Services" },
  { name: "Bay Central Medical Centre", short: "BCM", domain: "baycentral.example",
    context: "general practice medical centre in Busselton", contact: "William Clarke (Practice Manager)",
    records: "patient records and Medicare details", supplier: "Capes Medical Supplies" },
  { name: "Regional Accounting Excellence", short: "RAE", domain: "regionalaccounting.example",
    context: "accounting firm in Albany", contact: "Amelia Walker (Partner)",
    records: "client tax file number declarations and tax returns", supplier: "Great Southern Office Supplies" }
];

var STAFF_FIRST = ["Isla", "Henry", "Mia", "Thomas", "Grace", "Lachlan", "Ruby", "Ethan", "Sophie", "Matilda", "Oliver", "Chloe"];
var STAFF_LAST  = ["Smith", "Brown", "Wilson", "Taylor", "Lee", "Kelly", "Harris", "Clarke", "Walker", "Patterson", "Nguyen", "Miller"];
var TIMES = ["08:14", "08:47", "09:03", "09:22", "09:51", "10:08", "10:33", "11:15", "11:42", "13:07", "13:28", "14:02", "14:39", "15:11"];

/* ------------------------------------------------------------------ */
/* OPTION LISTS                                                        */
/* ------------------------------------------------------------------ */
var PLAYBOOKS = [
  { id: "phishing", label: "Phishing Playbook" },
  { id: "malware",  label: "Malware Playbook" },
  { id: "databreach", label: "Data Breach Playbook" }
];

var ESCALATIONS = [
  { id: "L1",   label: "L1 only: fix, log and close the ticket" },
  { id: "L2",   label: "L2 Senior Technician" },
  { id: "CIRT", label: "CIRT (Cyber Incident Response Team)" }
];

var REPORTS = [
  { id: "reportcyber", label: "ACSC ReportCyber (cyber.gov.au/report)",
    why: "ReportCyber is the way to report cybercrime to the Australian Government and police. The CIRT makes this report." },
  { id: "oaic", label: "OAIC Notifiable Data Breaches assessment",
    why: "If personal information may be involved, the CIRT must check if serious harm is likely. The check must be done within 30 days." },
  { id: "police", label: "WA Police",
    why: "Lost or stolen equipment and some crimes go to the police. The CIRT decides." },
  { id: "insurer", label: "Cyber insurer (claims line in the CIRP)",
    why: "Money loss, data exposure and outages can be covered by cyber insurance. The insurer must be told early." },
  { id: "bank", label: "The client's bank (to try to recall a payment)",
    why: "A bank can sometimes stop or recall a payment, but only if it is told very quickly." },
  { id: "none", label: "No external report is needed",
    why: "" }
];

var SEVERITIES = [
  { id: "Low", label: "Low" },
  { id: "Medium", label: "Medium" },
  { id: "High", label: "High" },
  { id: "Critical", label: "Critical" }
];

/* ------------------------------------------------------------------ */
/* ACTION LIBRARY                                                      */
/* allowed: true  = an L1 analyst is allowed to do this                */
/* allowed: false = L1 must NOT do this (explained in "warn")          */
/* ------------------------------------------------------------------ */
var ACTIONS = {
  isolate_device:  { allowed: true,  label: "Isolate the device in the EDR console",
    why: "Isolating stops the device talking to the network. The device stays on, so the evidence in memory is kept." },
  disable_account: { allowed: true,  label: "Disable the user's account",
    why: "A disabled account cannot be used by the attacker." },
  reset_password:  { allowed: true,  label: "Reset the user's password",
    why: "The attacker may know the old password. A new password stops them signing in again." },
  revoke_sessions: { allowed: true,  label: "Sign the user out of all sessions",
    why: "An attacker who is already signed in stays signed in after a password reset. Signing out all sessions removes them." },
  block_sender:    { allowed: true,  label: "Block the sender address and domain in the email filter",
    why: "This stops more emails from the same sender reaching the client." },
  block_url:       { allowed: true,  label: "Block the web link in the web filter",
    why: "This stops other staff reaching the same fake page." },
  block_hash:      { allowed: true,  label: "Block the file hash in the EDR console",
    why: "A blocked hash stops the same file running on other devices." },
  quarantine_email:{ allowed: true,  label: "Remove the email from all mailboxes using the email filter",
    why: "This removes the email from other inboxes before more people open it." },
  remove_share_link:{ allowed: true, label: "Remove the public sharing link from the folder",
    why: "Removing the link stops anyone else opening the files." },
  remote_lock:     { allowed: true,  label: "Lock the phone and block its access to company data in the device manager",
    why: "A locked device with blocked access cannot be used to reach company data." },
  keep_evidence:   { allowed: true,  label: "Save evidence: screenshots, email headers, alert details and times",
    why: "Evidence helps L2 and the CIRT find the scope. It may also be needed by police or the insurer." },
  recall_email:    { allowed: true,  label: "Ask the wrong recipient to delete the email and confirm in writing",
    why: "A written confirmation from the recipient reduces the harm and is useful evidence." },
  tell_client_bank:{ allowed: true,  label: "Tell the client contact to call their bank now",
    why: "Banks can only recall a payment if they are told quickly." },
  scan_device:     { allowed: true,  label: "Run a full antivirus scan on the device",
    why: "A scan is useful, but it does not replace isolating the device." },
  warn_staff:      { allowed: true,  label: "Send a short warning to staff about the email",
    why: "A short warning helps staff, but it does not stop the attack by itself." },

  block_ip_fw:     { allowed: false, label: "Block the attacker IP address on the client's firewall",
    warn: "Firewall changes are an L2 task. L1 does not have this access. Pass the IP address to L2." },
  wipe_device:     { allowed: false, label: "Wipe and reinstall the device now",
    warn: "A wipe destroys evidence. It needs L2 or CIRT approval." },
  power_off:       { allowed: false, label: "Turn the computer off",
    warn: "Turning off a computer can lose evidence that is only in memory. Isolate the device instead." },
  shutdown_network:{ allowed: false, label: "Take the whole client network offline",
    warn: "This is a business decision. Only the CIRT and the client can make it." },
  restore_backup:  { allowed: false, label: "Restore files from backup",
    warn: "It is too early to restore. L2 restores only after the threat is removed." },
  contact_attacker:{ allowed: false, label: "Reply to the sender or call the number in the email",
    warn: "Never contact the attacker. It can confirm your address is active and put you at risk." },
  delete_evidence: { allowed: false, label: "Delete the email or files so nobody sees them again",
    warn: "Deleting destroys evidence. Use the filter to remove or quarantine items, and keep a copy of the evidence." },
  close_ticket:    { allowed: false, label: "Close the ticket as a false alarm",
    warn: "The evidence shows a real incident. Closing the ticket would leave the problem open." },
  ignore_and_work: { allowed: false, label: "Tell the user to delete the app or email and carry on working",
    warn: "This does not block the attack. The account and device must be secured first." }
};

/* Evidence items for the ICTCYS406 extra question */
var EVIDENCE = {
  email_headers: "The original email with full headers",
  screenshot:    "Screenshots of the alert or fake page",
  edr_export:    "EDR alert details",
  signin_log:    "Sign-in log for the account",
  audit_log:     "File and sharing audit log",
  mdm_record:    "Device manager record (last check-in, encryption, location)",
  timeline:      "A time-stamped list of what happened and what you did",
  user_account:  "The user's own words about what they did",
  forward_all:   "Forward the suspicious email to all staff as a warning",
  reboot_first:  "Restart the device to see if the problem goes away"
};
var EVIDENCE_TRAPS = ["forward_all", "reboot_first"];
var EVIDENCE_WHY_TRAP = {
  forward_all:  "Forwarding a malicious email spreads the risk. Send a warning with a screenshot instead.",
  reboot_first: "A restart can erase evidence that is only in memory."
};

/* ------------------------------------------------------------------ */
/* RANDOM HELPERS (same generator as chat.js)                          */
/* ------------------------------------------------------------------ */
function makeRng(startSeed) {
  var state = startSeed >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickFrom(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function shuffle(rng, arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(rng() * (i + 1));
    var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

/* ------------------------------------------------------------------ */
/* SCENARIOS                                                           */
/* Each entry is a function that receives "c" (the context: client,     */
/* people, times, IOCs) and returns one incident.                      */
/*                                                                     */
/* Fields:                                                             */
/*   id, playbook, typeLabel, subject                                  */
/*   words.clear / words.vague : what the user says (level 1 / level 2)*/
/*   evidence[] : { source, clear, raw, iocs:[{t, v}] }                */
/*   key : the answer key (never sent to the browser)                  */
/*   model : model answers for the Situation Report                    */
/* ------------------------------------------------------------------ */
var SCENARIOS = [

  /* ---------------- PHISHING 1: password typed into a fake page ---- */
  function (c) {
    var sender = "security-alert@microsoft-verify.invalid";
    return {
      id: "P1", playbook: "phishing", typeLabel: "Phishing (credential harvesting)",
      subject: "Strange sign-in alert after clicking an email link",
      words: {
        clear: c.rep.first + " says: \"I got an email that said my password expires today. I clicked the link and typed my password in. The page looked odd. Now I have a sign-in alert from somewhere I have never been.\"",
        vague: c.rep.first + " says: \"Something is weird with my account. I got an alert. Can someone look at it? I have a client waiting on a quote.\""
      },
      evidence: [
        { source: "Email details", clear: "The email came from " + sender + " and has the subject \"Password expires today\".",
          raw: "From: Microsoft 365 Security <" + sender + ">\nSubject: Password expires today\nReceived: from mail-gw.invalid (203.0.113.40)\nDate: " + c.time,
          iocs: [{ t: "email", v: sender }] },
        { source: "Link in the email", clear: "The link goes to " + c.url + ".",
          raw: "href=\"" + c.url + "login\"",
          iocs: [{ t: "url", v: c.url }] },
        { source: "Microsoft 365 sign-in alert", clear: "A sign-in happened at " + c.timeEarly + " AWST from " + c.ipA + ". " + c.rep.first + " was at the office.",
          raw: c.timeEarly + ":07 SignIn Success user=" + c.rep.email + " ip=" + c.ipA + " app=OfficeHome mfa=remembered-device",
          iocs: [{ t: "ip", v: c.ipA }] }
      ],
      key: {
        playbook: "phishing", escalation: "L2",
        actions: { required: ["reset_password", "revoke_sessions", "block_url", "block_sender", "quarantine_email"],
                   neutral: ["keep_evidence", "warn_staff"],
                   traps: ["block_ip_fw", "delete_evidence", "wipe_device", "shutdown_network"] },
        reports: { required: ["reportcyber"], optional: [] },
        severity: "Medium",
        evidence: { required: ["email_headers", "signin_log", "screenshot", "timeline"], neutral: ["user_account"] },
        terms: [sender, c.url, c.ipA, c.rep.email],
        typeWords: ["phish", "credential"],
        explain: {
          playbook: "The user clicked a link in an email and typed a password. That is phishing, so use the Phishing Playbook.",
          escalation: "A real sign-in by an attacker has happened. L1 cannot search other mailboxes or block IP addresses on the firewall, so pass it to L2. No data loss is confirmed yet, so the CIRT is not needed at this point.",
          reports: "ACSC ReportCyber is recommended for a confirmed phishing attack with a successful sign-in. No personal information loss is confirmed yet, so there is no OAIC step now. L2 and the CIRT will check the mailbox."
        }
      },
      model: {
        description: "A staff member at " + c.client.name + " clicked a link in a fake \"Password expires today\" email and entered their password. A sign-in from " + c.ipA + " followed. The account may be controlled by an attacker.",
        scope: "One user account (" + c.rep.email + "). Mailbox and Microsoft 365 apps may be exposed. No other users confirmed yet.",
        impact: c.rep.full + " and anyone who emails them. Possible access to client emails and files.",
        severity: "Medium. One account is affected. No confirmed data loss yet.",
        notifications: "L2 Senior Technician told by ticket and phone. Client contact told.",
        assistance: "ACSC ReportCyber (made by the CIRT). L2 to check the mailbox for forwarding rules.",
        actions: "Reset password. Sign out all sessions. Block the sender and the web link. Remove the email from all mailboxes. Pass " + c.ipA + " to L2 for a firewall block.",
        notes: "Email sender: " + sender + ". Link: " + c.url + ".",
        contact: c.client.contact + " and the L2 Senior Technician on call."
      }
    };
  },

  /* ---------------- PHISHING 2: invoice fraud, money sent ---------- */
  function (c) {
    var fakeFrom = "accounts@" + c.client.supplier.toLowerCase().replace(/[^a-z]/g, "") + "-pty.invalid";
    var replyTo  = "payments.update@mail-reply.invalid";
    return {
      id: "P2", playbook: "phishing", typeLabel: "Phishing (business email compromise)",
      subject: "Supplier says they never sent the new bank details",
      words: {
        clear: c.rep.first + " in accounts says: \"Our supplier, " + c.client.supplier + ", emailed new bank details on Monday. We paid their invoice of $62,400 yesterday at 15:42. They have just rung. They did not send that email and they have not been paid.\"",
        vague: c.rep.first + " in accounts says: \"Can you check an email for me? A supplier invoice might be wrong. We paid something yesterday. It is a bit urgent and I think the owner will ask about it.\""
      },
      evidence: [
        { source: "Email header", clear: "The email was sent from " + fakeFrom + ". The Reply-To address is " + replyTo + ". The message first came from " + c.ipA + ".",
          raw: "From: " + c.client.supplier + " Accounts <" + fakeFrom + ">\nReply-To: " + replyTo + "\nReceived: from unknown (" + c.ipA + ")\nSubject: Updated bank details - please action",
          iocs: [{ t: "email", v: fakeFrom }, { t: "email", v: replyTo }, { t: "ip", v: c.ipA }] },
        { source: "Payment record", clear: "A payment of $62,400 was made at 15:42 yesterday to the new account.",
          raw: "2026 payment batch 15:42 AMOUNT=62400.00 BENEFICIARY=\"" + c.client.supplier + "\" ACCT=changed-by-email",
          iocs: [] }
      ],
      key: {
        playbook: "phishing", escalation: "CIRT",
        actions: { required: ["keep_evidence", "block_sender", "tell_client_bank"],
                   neutral: ["quarantine_email", "warn_staff"],
                   traps: ["contact_attacker", "delete_evidence", "block_ip_fw", "close_ticket"] },
        reports: { required: ["reportcyber", "insurer", "bank"], optional: ["police"] },
        severity: "High",
        evidence: { required: ["email_headers", "timeline", "screenshot"], neutral: ["user_account"] },
        terms: [fakeFrom, replyTo, c.ipA, "62,400"],
        typeWords: ["phish", "business email", "invoice", "bec", "fraud"],
        explain: {
          playbook: "This is a fake email that asked for a change of bank details. It is phishing (business email compromise), so use the Phishing Playbook.",
          escalation: "Money has already been paid. That is a financial loss over $50,000. Money loss needs the CIRT, and it needs them quickly.",
          reports: "Fraud is reported through ACSC ReportCyber, which also reaches the police. The bank must be told straight away. The insurer must be told early. No personal data is known to be lost, so there is no OAIC step yet."
        }
      },
      model: {
        description: "A fake email appeared to come from " + c.client.supplier + " and gave new bank details. " + c.client.name + " paid $62,400 to the new account at 15:42 yesterday. The real supplier says they sent nothing and have not been paid.",
        scope: "Accounts email. One payment. Possible attacker access to the supplier relationship.",
        impact: "The client has lost $62,400. The supplier has not been paid.",
        severity: "High. Financial loss is over $50,000.",
        notifications: "CIRT told by phone and ticket. Client contact told to call their bank now.",
        assistance: "ACSC ReportCyber, the client's bank, the cyber insurer. All made by the CIRT and the client.",
        actions: "Keep the original email with headers. Block the sender. Tell the client to call their bank now. Do not reply to the email.",
        notes: "Fake sender: " + fakeFrom + ". Reply-To: " + replyTo + ". First source IP: " + c.ipA + ".",
        contact: c.client.contact + " and the CIRT lead."
      }
    };
  },

  /* ---------------- PHISHING 3: reported, nobody clicked ----------- */
  function (c) {
    var sender = "delivery-notice@parcel-fee-update.invalid";
    return {
      id: "P3", playbook: "phishing", typeLabel: "Phishing (reported, nobody clicked)",
      subject: "Suspicious parcel email, three staff received it",
      words: {
        clear: c.rep.first + " at reception says: \"I got a parcel email asking me to pay a $1.99 fee. I did not click anything. I think two other people got it too.\"",
        vague: c.rep.first + " at reception says: \"This email looks odd. I did not do anything with it. Should I be worried or can I just delete it?\""
      },
      evidence: [
        { source: "Email details", clear: "The email came from " + sender + ". It is in 3 mailboxes.",
          raw: "From: Parcel Service <" + sender + ">\nSubject: Fee required to redeliver your parcel\nRecipients in tenant: 3",
          iocs: [{ t: "email", v: sender }] },
        { source: "Link in the email", clear: "The link goes to " + c.url + ".",
          raw: "href=\"" + c.url + "pay\"",
          iocs: [{ t: "url", v: c.url }] },
        { source: "Email filter report", clear: "The filter shows 0 clicks on the link. No one has signed in anywhere new.",
          raw: "UrlClick events=0 | SignIn anomalies (24h)=0 | Attachments=0",
          iocs: [] }
      ],
      key: {
        playbook: "phishing", escalation: "L1",
        actions: { required: ["quarantine_email", "block_sender", "block_url", "keep_evidence"],
                   neutral: ["warn_staff"],
                   traps: ["disable_account", "shutdown_network", "wipe_device", "block_ip_fw"] },
        reports: { required: [], optional: ["reportcyber"] },
        severity: "Low",
        evidence: { required: ["email_headers", "screenshot"], neutral: ["timeline", "user_account"] },
        terms: [sender, c.url, "3 mailboxes", "no click"],
        typeWords: ["phish"],
        explain: {
          playbook: "This is a fake email. It tries to trick people into paying a fee. Use the Phishing Playbook.",
          escalation: "Nobody clicked, no one signed in anywhere new, and L1 can remove the email and block the sender and link. L1 fixes it, logs it and closes the ticket.",
          reports: "There was no impact, so no external report is needed. Reporting to ReportCyber is allowed and helps others, but it is not required."
        }
      },
      model: {
        description: "Three staff at " + c.client.name + " received a fake parcel email with a link to " + c.url + ". No one clicked the link. No account sign-in problems were found.",
        scope: "3 mailboxes. No devices or accounts affected.",
        impact: "No impact. Staff time to remove the email.",
        severity: "Low. Blocked before anyone clicked.",
        notifications: "Ticket logged. Staff who got the email told to ignore it.",
        assistance: "None needed. ReportCyber is optional.",
        actions: "Remove the email from all 3 mailboxes. Block the sender and the web link. Keep a screenshot of the email headers.",
        notes: "Sender: " + sender + ". Link: " + c.url + ". Filter shows 0 clicks.",
        contact: c.client.contact + "."
      }
    };
  },

  /* ---------------- MALWARE 1: infostealer on one workstation ------ */
  function (c) {
    return {
      id: "M1", playbook: "malware", typeLabel: "Malware (information stealer)",
      subject: "EDR alert: suspicious program on a work computer",
      words: {
        clear: c.rep.first + " says: \"My computer is slow and an antivirus box popped up. I opened an attachment called " + c.hash.file + " from an email about a delivery.\"",
        vague: c.rep.first + " says: \"My PC is running slowly and a box popped up and went away. It was probably nothing. Can someone have a quick look?\""
      },
      evidence: [
        { source: "EDR alert on " + c.dev, clear: "The file " + c.hash.file + " ran from the Downloads folder. The EDR stopped it and quarantined it. The EDR also reports credential theft behaviour.",
          raw: c.time + " ALERT " + c.dev + " user=" + c.rep.email + " proc=" + c.hash.file + " path=C:\\Users\\" + c.rep.first.toLowerCase() + "\\Downloads\\ action=quarantined behaviour=credential_access",
          iocs: [{ t: "file", v: c.hash.file }] },
        { source: "File hash", clear: "SHA256: " + c.hash.sha256,
          raw: "sha256=" + c.hash.sha256,
          iocs: [{ t: "hash", v: c.hash.sha256 }] },
        { source: "Network log", clear: "In the last 10 minutes the computer made outbound connections to " + c.ipA + " on port 587 (an email sending port).",
          raw: c.timeEarly + ":58 OUT " + c.dev + " 192.0.2.25 -> " + c.ipA + ":587 SYN bytes=48210",
          iocs: [{ t: "ip", v: c.ipA }] }
      ],
      key: {
        playbook: "malware", escalation: "L2",
        actions: { required: ["isolate_device", "block_hash", "reset_password", "revoke_sessions", "keep_evidence"],
                   neutral: ["scan_device", "warn_staff"],
                   traps: ["power_off", "wipe_device", "block_ip_fw", "close_ticket"] },
        reports: { required: ["reportcyber"], optional: [] },
        severity: "Medium",
        evidence: { required: ["edr_export", "timeline", "screenshot"], neutral: ["user_account"] },
        terms: [c.hash.file, c.hash.sha256, c.ipA, c.dev],
        typeWords: ["malware", "infostealer", "info stealer", "trojan", "stealer", "agent"],
        explain: {
          playbook: "A program ran and tried to steal passwords. That is malware, so use the Malware Playbook.",
          escalation: "L1 can isolate the device and block the hash. L2 must check other devices, block the IP address on the firewall and check if passwords were used. One device is affected and there is no known data loss, so the CIRT is not needed yet.",
          reports: "ACSC ReportCyber is recommended for a confirmed malware infection. There is no confirmed loss of personal information yet."
        }
      },
      model: {
        description: "On " + c.dev + ", " + c.rep.full + " opened " + c.hash.file + " from an email. The EDR stopped it and found credential theft behaviour. The computer sent data to " + c.ipA + " on port 587.",
        scope: "One computer (" + c.dev + ") and the user's saved passwords. No other devices confirmed.",
        impact: c.rep.full + ". Stolen passwords may be used to reach email and apps.",
        severity: "Medium. One device. Credential theft is likely.",
        notifications: "L2 Senior Technician told by ticket and phone. Client contact told.",
        assistance: "L2 to block " + c.ipA + " on the firewall and check other devices. ACSC ReportCyber by the CIRT.",
        actions: "Isolate " + c.dev + " in the EDR. Block the file hash. Reset the password. Sign out all sessions. Keep the EDR alert as evidence. Do not turn the computer off.",
        notes: "File: " + c.hash.file + ". SHA256: " + c.hash.sha256 + ". Destination: " + c.ipA + ":587.",
        contact: c.client.contact + " and the L2 Senior Technician on call."
      }
    };
  },

  /* ---------------- MALWARE 2: spreading, admin account used ------- */
  function (c) {
    return {
      id: "M2", playbook: "malware", typeLabel: "Malware (spreading, privileged account)",
      subject: "Several computers slow, EDR alerts on four devices",
      words: {
        clear: c.rep.first + " says: \"Four of us have slow computers and the shared files will not open properly. The EDR shows alerts on all four.\"",
        vague: c.rep.first + " says: \"Everything is slow today. The shared drive is playing up. Is the internet down? We have a deadline this afternoon.\""
      },
      evidence: [
        { source: "EDR console", clear: "The same file hash was found on 4 devices (" + c.dev + " and 3 others) in 30 minutes. The file name is " + c.hash.file + ".",
          raw: c.time + " ALERT x4 hosts=" + c.dev + ",+3 proc=" + c.hash.file + " sha256=" + c.hash.sha256 + " action=detected",
          iocs: [{ t: "file", v: c.hash.file }, { t: "hash", v: c.hash.sha256 }] },
        { source: "Server sign-in log", clear: "An administrator account signed in to the file server from " + c.ipA + ". That address is outside the country and is not a client address.",
          raw: c.timeEarly + ":31 4624 FILESRV01 user=svc-admin logon=10 src=" + c.ipA,
          iocs: [{ t: "ip", v: c.ipA }] },
        { source: "File server", clear: "The file server holds " + c.client.records + ".",
          raw: "FILESRV01 share=\\\\FILESRV01\\Records (" + c.client.records + ")",
          iocs: [] }
      ],
      key: {
        playbook: "malware", escalation: "CIRT",
        actions: { required: ["isolate_device", "block_hash", "disable_account", "keep_evidence"],
                   neutral: ["warn_staff", "scan_device"],
                   traps: ["shutdown_network", "restore_backup", "power_off", "block_ip_fw", "contact_attacker"] },
        reports: { required: ["reportcyber", "insurer", "oaic"], optional: ["police"] },
        severity: "High",
        evidence: { required: ["edr_export", "signin_log", "timeline"], neutral: ["screenshot", "user_account"] },
        terms: [c.hash.file, c.hash.sha256, c.ipA, "svc-admin"],
        typeWords: ["malware", "infostealer", "stealer", "trojan", "agent"],
        explain: {
          playbook: "The same bad file is on four devices. That is malware, so use the Malware Playbook. The file server holds personal information, so the Data Breach Playbook is also needed.",
          escalation: "The malware is spreading and an administrator account was used by an outside address. A server with personal records is at risk. Spreading malware with a privileged account needs the CIRT.",
          reports: "Use ACSC ReportCyber and tell the insurer. Personal records may have been reached, so the CIRT must start an OAIC Notifiable Data Breaches assessment."
        }
      },
      model: {
        description: "The file " + c.hash.file + " was found on 4 devices at " + c.client.name + " within 30 minutes. An administrator account signed in to the file server from " + c.ipA + ". The server holds " + c.client.records + ".",
        scope: "4 devices, the file server FILESRV01 and the svc-admin account. The scope may grow.",
        impact: "Staff on the 4 devices. Clients whose records are on the file server.",
        severity: "High. Malware is spreading. There is a risk to personal data.",
        notifications: "CIRT told by phone and ticket. L2 told. Client contact told.",
        assistance: "ACSC ReportCyber, the cyber insurer and an OAIC assessment. All through the CIRT.",
        actions: "Isolate the affected devices. Block the hash. Disable the svc-admin account. Keep the EDR and server logs as evidence. Do not shut down the network. That is a CIRT and client decision.",
        notes: "File: " + c.hash.file + ". SHA256: " + c.hash.sha256 + ". Source IP: " + c.ipA + ".",
        contact: c.client.contact + " and the CIRT lead."
      }
    };
  },

  /* ---------------- MALWARE 3: bad app on a work phone ------------- */
  function (c) {
    return {
      id: "M3", playbook: "malware", typeLabel: "Malware (mobile device)",
      subject: "Work phone installed an app from a text message link",
      words: {
        clear: c.rep.first + " says: \"I got a text about a parcel fee. I tapped the link and it asked me to install a Parcel Tracker app. I did. Now my phone shows a lot of pop-ups.\"",
        vague: c.rep.first + " says: \"My work phone is acting up with pop-ups. I might have tapped something in a text. I need the phone for a site visit at 1pm.\""
      },
      evidence: [
        { source: "Text message", clear: "The text had a link to " + c.url + ".",
          raw: "SMS: \"Parcel fee unpaid. Pay now: " + c.url + "\"",
          iocs: [{ t: "url", v: c.url }] },
        { source: "Device manager alert", clear: "The device manager shows an app from an unknown source called \"Parcel Tracker\". The app asked for SMS and accessibility permissions. The phone is now marked non-compliant.",
          raw: c.time + " MDM device=" + c.dev.replace("PC", "MOB") + " user=" + c.rep.email + " app=ParcelTracker source=unknown perms=SMS,ACCESSIBILITY compliance=FAIL",
          iocs: [{ t: "device", v: c.dev.replace("PC", "MOB") }] },
        { source: "Network log", clear: "The phone connected to " + c.ipA + " after the app was installed.",
          raw: c.timeEarly + ":44 OUT " + c.dev.replace("PC", "MOB") + " -> " + c.ipA + ":443 bytes=15320",
          iocs: [{ t: "ip", v: c.ipA }] }
      ],
      key: {
        playbook: "malware", escalation: "L2",
        actions: { required: ["remote_lock", "block_url", "reset_password", "revoke_sessions"],
                   neutral: ["keep_evidence", "warn_staff"],
                   traps: ["wipe_device", "ignore_and_work", "block_ip_fw", "shutdown_network"] },
        reports: { required: ["reportcyber"], optional: [] },
        severity: "Medium",
        evidence: { required: ["mdm_record", "screenshot", "timeline"], neutral: ["user_account"] },
        terms: [c.url, c.ipA, "Parcel Tracker", c.dev.replace("PC", "MOB")],
        typeWords: ["malware", "mobile", "smish", "trojan", "app"],
        explain: {
          playbook: "A harmful app was installed on a work phone. That is malware, so use the Malware Playbook.",
          escalation: "L1 can lock the phone, block access and reset the password. A wipe needs approval, and L2 must check for stolen data. One device and no known data loss means L2, not the CIRT.",
          reports: "ACSC ReportCyber is recommended for a confirmed malware infection. No personal information loss is confirmed."
        }
      },
      model: {
        description: "A work phone at " + c.client.name + " installed an app called \"Parcel Tracker\" from a text message link (" + c.url + "). The app asked for SMS and accessibility permissions. The phone connected to " + c.ipA + ".",
        scope: "One mobile device (" + c.dev.replace("PC", "MOB") + ") and the user's account.",
        impact: c.rep.full + ". Text messages, codes and app data may be exposed.",
        severity: "Medium. One device. Data theft is possible.",
        notifications: "L2 Senior Technician told by ticket. Client contact told.",
        assistance: "L2 to decide on a wipe and check for stolen data. ACSC ReportCyber by the CIRT.",
        actions: "Lock the phone and block its access in the device manager. Block the web link. Reset the password. Sign out all sessions. Do not wipe without L2 approval.",
        notes: "Link: " + c.url + ". Destination IP: " + c.ipA + ". App: Parcel Tracker.",
        contact: c.client.contact + " and the L2 Senior Technician on call."
      }
    };
  },

  /* ---------------- DATA BREACH 1: public sharing link ------------- */
  function (c) {
    return {
      id: "D1", playbook: "databreach", typeLabel: "Data breach (files exposed to the internet)",
      reporterName: c.client.contact.split(" (")[0],
      subject: "Outside person says they can see the client's files",
      words: {
        clear: c.client.contact.split(" (")[0] + " says: \"A stranger rang and said they can open our " + c.client.records + " folder without a password. Please check this now.\"",
        vague: c.client.contact.split(" (")[0] + " says: \"Someone rang about our shared folder. They said something about being able to see it. I am not sure what they mean. Can you look?\""
      },
      evidence: [
        { source: "Microsoft 365 sharing report", clear: "The folder \"Records\" has a link set to \"Anyone with the link\". It was created 21 days ago. It holds " + c.client.records + ".",
          raw: "SharePoint /Records LinkType=Anyone Created=-21d Items=2,140 Sensitivity=none",
          iocs: [] },
        { source: "Audit log", clear: "Files were downloaded by two outside addresses: " + c.ipA + " and " + c.ipB + ".",
          raw: "FileDownloaded x312 ip=" + c.ipA + " | FileDownloaded x97 ip=" + c.ipB + " | user=anonymous",
          iocs: [{ t: "ip", v: c.ipA }, { t: "ip", v: c.ipB }] },
        { source: "Records in the folder", clear: "The folder holds personal information of about 140 people.",
          raw: "Records approx 140 individuals (names, addresses, ID details)",
          iocs: [] }
      ],
      key: {
        playbook: "databreach", escalation: "CIRT",
        actions: { required: ["remove_share_link", "keep_evidence"],
                   neutral: [],
                   traps: ["delete_evidence", "block_ip_fw", "shutdown_network", "close_ticket", "contact_attacker"] },
        reports: { required: ["oaic", "reportcyber", "insurer"], optional: ["police"] },
        severity: "Critical",
        evidence: { required: ["audit_log", "screenshot", "timeline"], neutral: ["user_account"] },
        terms: [c.ipA, c.ipB, "anyone with the link", "140"],
        typeWords: ["data breach", "breach", "exposure", "exposed", "data"],
        explain: {
          playbook: "Personal information was exposed to people who should not see it. That is a data breach, so use the Data Breach Playbook.",
          escalation: "Personal information of about 140 people was downloaded by outside addresses. That is a definite breach of personal data. Any breach of personal information goes to the CIRT, who work with the client's privacy officer.",
          reports: "The CIRT must start an OAIC Notifiable Data Breaches assessment. It must be done within 30 days. Use ACSC ReportCyber and tell the insurer."
        }
      },
      model: {
        description: "A folder at " + c.client.name + " holding " + c.client.records + " has been open to \"Anyone with the link\" for 21 days. Outside addresses " + c.ipA + " and " + c.ipB + " downloaded files. About 140 people are affected.",
        scope: "SharePoint folder \"Records\" (2,140 items). Two outside IP addresses.",
        impact: "About 140 people whose personal information was downloaded. The client's reputation and legal duties.",
        severity: "Critical. A definite breach of personal information.",
        notifications: "CIRT told by phone and ticket. Client contact told.",
        assistance: "OAIC assessment, ACSC ReportCyber and the cyber insurer. All through the CIRT.",
        actions: "Remove the public sharing link. Keep the audit log and screenshots. Do not delete any files. Pass the two IP addresses to L2.",
        notes: "Download IPs: " + c.ipA + " and " + c.ipB + ". Link type: Anyone with the link. Open for 21 days.",
        contact: c.client.contact + " and the CIRT lead."
      }
    };
  },

  /* ---------------- DATA BREACH 2: wrong recipient ----------------- */
  function (c) {
    var wrong = "j.hartwell@mailbox-host.invalid";
    return {
      id: "D2", playbook: "databreach", typeLabel: "Data breach (email sent to the wrong person)",
      subject: "Spreadsheet with customer details emailed to the wrong address",
      words: {
        clear: c.rep.first + " says: \"I emailed a spreadsheet of 38 customers (names, addresses and phone numbers) to the wrong person outside our company. The address was auto-completed. The person has replied and says they have deleted it.\"",
        vague: c.rep.first + " says: \"I think I sent a file to the wrong person. They replied and said it is gone. It is probably fine. I just wanted to let IT know.\""
      },
      evidence: [
        { source: "Sent email", clear: "The email went to " + wrong + " at " + c.timeEarly + ":12. It had the file Customer_List.xlsx attached.",
          raw: "To: " + wrong + "\nFrom: " + c.rep.email + "\nAttach: Customer_List.xlsx (38 rows: name, address, phone)\nSent: " + c.timeEarly + ":12",
          iocs: [{ t: "email", v: wrong }, { t: "file", v: "Customer_List.xlsx" }] },
        { source: "Reply from the recipient", clear: "The recipient wrote: \"Sorry, wrong person. I have deleted it.\" They did not say if they forwarded it.",
          raw: "Reply: \"Sorry, wrong person - deleted.\" (no confirmation of forwarding)",
          iocs: [] }
      ],
      key: {
        playbook: "databreach", escalation: "CIRT",
        actions: { required: ["keep_evidence", "recall_email"],
                   neutral: ["warn_staff"],
                   traps: ["delete_evidence", "close_ticket", "shutdown_network", "disable_account"] },
        reports: { required: ["oaic"], optional: [] },
        severity: "Medium",
        evidence: { required: ["timeline", "user_account"], neutral: ["screenshot", "email_headers"] },
        terms: [wrong, "Customer_List.xlsx", "38"],
        typeWords: ["data breach", "breach", "data", "disclosure", "wrong"],
        explain: {
          playbook: "Personal information was sent to someone who should not have it. That is a data breach, so use the Data Breach Playbook.",
          escalation: "Names, addresses and phone numbers of 38 people went outside the company. Any breach of personal information goes to the CIRT. The CIRT and the client's privacy officer decide if it must be notified.",
          reports: "The CIRT must start an OAIC Notifiable Data Breaches assessment. It may find that serious harm is not likely, but the assessment still has to be done and written down."
        }
      },
      model: {
        description: "A staff member at " + c.client.name + " emailed Customer_List.xlsx (38 customers: names, addresses, phone numbers) to the wrong outside address (" + wrong + "). The recipient says they deleted it.",
        scope: "One email and one file. 38 people. One outside recipient.",
        impact: "38 customers whose contact details were disclosed. Low to medium harm risk.",
        severity: "Medium. A small amount of non-sensitive personal data.",
        notifications: "CIRT and the client's privacy officer told by ticket and phone.",
        assistance: "OAIC assessment by the CIRT.",
        actions: "Keep a copy of the sent email. Ask the recipient to confirm deletion in writing. Do not delete the sent email.",
        notes: "Wrong address: " + wrong + ". File: Customer_List.xlsx.",
        contact: c.client.contact + " and the CIRT lead."
      }
    };
  },

  /* ---------------- DATA BREACH 3: lost, encrypted phone ----------- */
  function (c) {
    var mob = c.dev.replace("PC", "MOB");
    return {
      id: "D3", playbook: "databreach", typeLabel: "Data breach (lost device)",
      subject: "Work phone left in a taxi",
      words: {
        clear: c.rep.first + " says: \"I left my work phone in a taxi last night. I rang the taxi company and they have not found it.\"",
        vague: c.rep.first + " says: \"I cannot find my work phone. It might be in a taxi. I am sure someone will hand it in.\""
      },
      evidence: [
        { source: "Device manager record", clear: "Device " + mob + " is encrypted and has a PIN. It last checked in at 21:40 yesterday.",
          raw: "MDM " + mob + " user=" + c.rep.email + " encryption=ON passcode=SET lastCheckIn=-" + 12 + "h",
          iocs: [{ t: "device", v: mob }] },
        { source: "Apps on the phone", clear: "The phone has Outlook and Teams only. No client files are saved on it.",
          raw: "Managed apps: Outlook, Teams | LocalFiles=0 | Compliance=OK at last check-in",
          iocs: [] },
        { source: "Sign-in log", clear: "No new sign-ins have been made with the user's account since the phone went missing.",
          raw: "SignIn (since lastCheckIn): 0 events from new devices",
          iocs: [] }
      ],
      key: {
        playbook: "databreach", escalation: "L2",
        actions: { required: ["remote_lock", "revoke_sessions", "keep_evidence"],
                   neutral: ["reset_password", "warn_staff"],
                   traps: ["wipe_device", "ignore_and_work", "shutdown_network", "close_ticket"] },
        reports: { required: [], optional: ["police", "reportcyber"] },
        severity: "Low",
        evidence: { required: ["mdm_record", "signin_log", "timeline"], neutral: ["user_account"] },
        terms: [mob, "encrypted", "21:40", "taxi"],
        typeWords: ["data breach", "lost", "loss", "device", "breach"],
        explain: {
          playbook: "A work device with access to company data is lost. Use the Data Breach Playbook to check if data was exposed.",
          escalation: "The phone is encrypted, has a PIN and holds no local files. L1 can lock it and sign out the account. L2 decides if a wipe is needed and records why no breach is likely. The CIRT is not needed unless the checks change.",
          reports: "An encrypted and locked phone with no sign-ins is unlikely to be an eligible data breach, so an OAIC report is not needed. A police report for a lost phone is optional."
        }
      },
      model: {
        description: "A work phone (" + mob + ") belonging to " + c.rep.full + " at " + c.client.name + " was left in a taxi. The phone is encrypted, has a PIN and holds no client files. It last checked in at 21:40 yesterday.",
        scope: "One mobile device and the user's account.",
        impact: "One user. Low risk because the phone is encrypted and locked.",
        severity: "Low. No sign of access to data.",
        notifications: "L2 Senior Technician told by ticket. Client contact told.",
        assistance: "None needed from other organisations. A police report is optional.",
        actions: "Lock the phone and block its access in the device manager. Sign out all sessions. Record the check-in time. L2 decides on a wipe.",
        notes: "Device: " + mob + ". Encrypted with PIN. Last check-in 21:40. No new sign-ins.",
        contact: c.client.contact + " and the L2 Senior Technician on call."
      }
    };
  }
];

/* ------------------------------------------------------------------ */
/* buildSession                                                        */
/* Builds one complete incident from a seed. Returns { pub, key }.     */
/* "pub" goes to the browser. "key" stays on the server.               */
/* ------------------------------------------------------------------ */
function buildSession(seed, level, dateLabel) {
  if (!LEVELS[level]) { throw new Error("Unknown level"); }
  var rng = makeRng(seed);

  /* The order of these picks must stay the same. Changing it changes what
     each seed builds, and older seeds saved in the database would no longer
     match their answer key. */
  var scenarioFn = pickFrom(rng, SCENARIOS);
  var client = pickFrom(rng, CLIENTS);
  var first  = pickFrom(rng, STAFF_FIRST);
  var last   = pickFrom(rng, STAFF_LAST);
  var time   = pickFrom(rng, TIMES);
  var ipA    = pickFrom(rng, IP_BANK);
  var ipB    = pickFrom(rng, IP_BANK.filter(function (ip) { return ip !== ipA; }));
  var url    = pickFrom(rng, URL_BANK);
  var hash   = pickFrom(rng, HASH_BANK);
  var devNum = 10 + Math.floor(rng() * 80);
  var ticketNo = "INC-" + (1000 + Math.floor(rng() * 9000));

  var hh = parseInt(time.slice(0, 2), 10);
  var timeEarly = ("0" + (hh - 1)).slice(-2);   /* the hour before the ticket, so alert times come before it */

  var c = {
    client: client,
    rep: { first: first, last: last, full: first + " " + last,
           email: first.toLowerCase() + "." + last.toLowerCase() + "@" + client.domain },
    dev: client.short + "-PC-" + devNum,
    time: time, timeEarly: timeEarly,
    ipA: ipA, ipB: ipB, url: url, hash: hash
  };
  var sc = scenarioFn(c);

  /* Answer options. The correct and the wrong ones are mixed. The server
     never says which are which. */
  var k = sc.key;
  var actionIds = shuffle(rng, k.actions.required.concat(k.actions.neutral, k.actions.traps));
  var options = {
    playbooks: PLAYBOOKS,
    actions: actionIds.map(function (id) { return { id: id, label: ACTIONS[id].label }; }),
    escalations: ESCALATIONS,
    reports: REPORTS.map(function (r) { return { id: r.id, label: r.label }; }),
    severities: SEVERITIES,
    evidence: shuffle(rng, k.evidence.required.concat(k.evidence.neutral, EVIDENCE_TRAPS))
                .map(function (id) { return { id: id, label: EVIDENCE[id] }; })
  };

  /* The ticket. Level 1 shows labelled evidence and an IOC box. Level 2
     shows raw log lines, some noise, and no IOC box. */
  var ticket = {
    number: ticketNo,
    client: client.name,
    clientContext: client.context,
    clientContact: client.contact,
    reporter: sc.reporterName || c.rep.full,
    received: (dateLabel ? dateLabel + ", " : "") + time + " AWST",
    receivedTime: time,
    subject: sc.subject,
    message: level === "BSBXCS302" ? sc.words.clear : sc.words.vague,
    level: level
  };

  if (level === "BSBXCS302") {
    ticket.evidence = sc.evidence.map(function (e) { return { source: e.source, text: e.clear }; });
    var seen = {}, iocs = [];
    sc.evidence.forEach(function (e) {
      e.iocs.forEach(function (i) { if (!seen[i.v]) { seen[i.v] = 1; iocs.push(i); } });
    });
    ticket.iocs = iocs;
  } else {
    ticket.evidenceRaw = sc.evidence.map(function (e) { return { source: e.source, text: e.raw }; });
    ticket.noise = [
      timeEarly + ":02 INFO  backup job completed (192.0.2.50)",
      timeEarly + ":20 WARN  printer " + client.short + "-PRN-02 offline",
      timeEarly + ":41 INFO  Windows Update check ok (" + c.dev + ")"
    ];
    ticket.pressure = "The client says they need to be working again as soon as possible.";
  }

  return {
    pub: { scenarioId: sc.id, ticket: ticket, options: options },
    key: sc,
    ctx: c,
    level: level
  };
}

/* ------------------------------------------------------------------ */
/* MARKING                                                             */
/* ------------------------------------------------------------------ */

/* Make student text easy to compare: lower case, undo "defanging". */
function norm(s) {
  return String(s || "").toLowerCase()
    .replace(/\[\.\]/g, ".").replace(/\(\.\)/g, ".").replace(/hxxp/g, "http")
    .replace(/\s+/g, " ");
}
function wordCount(s) { var t = String(s || "").trim(); return t ? t.split(/\s+/).length : 0; }
function setOf(arr) { var o = {}; (arr || []).forEach(function (x) { o[x] = true; }); return o; }

function mark(built, ans, rep) {
  var key = built.key.key;
  var level = built.level;
  ans = ans || {}; rep = rep || {};
  var out = { criteria: [], extra: [], model: built.key.model, typeLabel: built.key.typeLabel };

  /* ---- 2.1 Block the attack ---- */
  var chosen = setOf(ans.actions);
  var a = key.actions, got = 0, items = [];
  a.required.forEach(function (id) {
    var hit = !!chosen[id];
    if (hit) { got++; }
    items.push({ ok: hit, text: ACTIONS[id].label, note: hit ? ACTIONS[id].why : "You missed this. " + ACTIONS[id].why });
  });
  a.traps.forEach(function (id) {
    if (chosen[id]) { got--; items.push({ ok: false, text: ACTIONS[id].label, note: ACTIONS[id].warn }); }
  });
  a.neutral.forEach(function (id) {
    if (chosen[id]) { items.push({ ok: null, text: ACTIONS[id].label, note: "Fine to do. " + ACTIONS[id].why }); }
  });
  out.criteria.push({ code: "2.1", title: "Block and report the breach", got: Math.max(0, got), max: a.required.length, items: items });

  /* ---- 2.2 Respond using the plan: playbook + escalation ---- */
  var pbOk = ans.playbook === key.playbook;
  var esOk = ans.escalation === key.escalation;
  var pbLabel = PLAYBOOKS.filter(function (p) { return p.id === key.playbook; })[0].label;
  var esLabel = ESCALATIONS.filter(function (e) { return e.id === key.escalation; })[0].label;
  var items22 = [
    { ok: pbOk, text: "Playbook: " + pbLabel, note: key.explain.playbook },
    { ok: esOk, text: "Next escalation point: " + esLabel, note: key.explain.escalation }
  ];
  var got22 = (pbOk ? 1 : 0) + (esOk ? 1 : 0), max22 = 2;
  if (level === "ICTCYS406") {
    var ev = key.evidence, evChosen = setOf(ans.evidence), evGot = 0;
    ev.required.forEach(function (id) {
      var hit = !!evChosen[id]; if (hit) { evGot++; }
      items22.push({ ok: hit, text: "Keep evidence: " + EVIDENCE[id], note: hit ? "Good. Evidence helps L2 and the CIRT." : "You missed this evidence." });
    });
    EVIDENCE_TRAPS.forEach(function (id) {
      if (evChosen[id]) { evGot--; items22.push({ ok: false, text: EVIDENCE[id], note: EVIDENCE_WHY_TRAP[id] }); }
    });
    got22 += Math.max(0, evGot); max22 += ev.required.length;
  }
  out.criteria.push({ code: "2.2", title: "Respond using the response plan", got: got22, max: max22, items: items22 });

  /* ---- 2.3 Report to the right places ---- */
  var rp = key.reports, rChosen = setOf(ans.reports), rHits = 0, rWrong = 0, items23 = [];
  var optional = setOf(rp.optional), required = setOf(rp.required);
  REPORTS.forEach(function (r) {
    if (r.id === "none") { return; }
    var picked = !!rChosen[r.id];
    if (required[r.id]) {
      if (picked) { rHits++; items23.push({ ok: true, text: r.label, note: r.why }); }
      else { items23.push({ ok: false, text: r.label, note: "You missed this one. " + r.why }); }
    } else if (picked && optional[r.id]) {
      items23.push({ ok: null, text: r.label, note: "Allowed, but not required here." });
    } else if (picked) {
      rWrong++; items23.push({ ok: false, text: r.label, note: "Not needed for this incident." });
    }
  });
  if (rChosen.none && rp.required.length > 0) { rWrong++; items23.push({ ok: false, text: "No external report is needed", note: "A report is needed here." }); }
  var max23 = Math.max(1, rp.required.length), got23;
  if (rp.required.length === 0) { got23 = rWrong === 0 ? 1 : 0; }
  else { got23 = Math.max(0, rHits - rWrong); }
  items23.push({ ok: null, text: "Reason", note: key.explain.reports });
  out.criteria.push({ code: "2.3", title: "Report following legislation and policy", got: got23, max: max23, items: items23 });

  /* ---- 3.1 Situation Report quality ---- */
  var all = norm([rep.description, rep.scope, rep.impact, rep.severity, rep.notifications,
                  rep.assistance, rep.actions, rep.notes].join(" "));
  var checks = [];
  function chk(text, ok, note) { checks.push({ ok: ok, text: text, note: note }); }
  chk("Author, date and time filled in", !!(rep.author && rep.author.trim() && rep.dateOfEntry && rep.timeOfEntry),
      "The report must say who wrote it and when.");
  var hhmm = built.ctx.time, hNoZero = hhmm.replace(/^0/, "");
  var detected = norm(rep.detected).replace(/[.]/g, ":");
  chk("Date and time detected matches the ticket", detected.indexOf(hhmm) !== -1 || detected.indexOf(hNoZero) !== -1,
      "Copy the time from the ticket (" + hhmm + " AWST).");
  chk("Status is New, In Progress or Resolved", /\b(new|in progress|resolved)\b/.test(norm(rep.status)),
      "Use one of the three status words from the template.");
  var typeText = norm(rep.type);
  chk("Incident type names the threat", key.typeWords.some(function (w) { return typeText.indexOf(w) !== -1; }),
      "Name the type of threat, for example: " + key.typeWords.slice(0, 2).join(" or ") + ".");
  var wc = wordCount(rep.description);
  chk("Description is clear and under 100 words", wc >= 8 && wc <= 100,
      "Your description has " + wc + " words. Write 8 to 100 words.");
  var termHits = key.terms.filter(function (t) { return all.indexOf(norm(t)) !== -1; });
  chk("Report includes at least 2 key details from the ticket (for example IP address, link, file or address)",
      termHits.length >= 2, "You included " + termHits.length + ". Copy the exact indicators from the ticket.");
  chk("Scope and impact are filled in", wordCount(rep.scope) >= 3 && wordCount(rep.impact) >= 3,
      "Say what is affected (scope) and who is affected (impact).");
  chk("Notifications, assistance and recommended actions are filled in",
      wordCount(rep.notifications) >= 2 && wordCount(rep.assistance) >= 2 && wordCount(rep.actions) >= 3,
      "Say who you told, what help is needed, and what should happen next.");
  var got31 = checks.filter(function (x) { return x.ok; }).length, max31 = checks.length;
  if (level === "ICTCYS406") {
    var sevOk = ans.severity === key.severity;
    checks.push({ ok: sevOk, text: "Severity rating: " + key.severity,
      note: "Use the severity table in the playbook: Low, Medium, High or Critical. The answer here is " + key.severity + "." });
    got31 += sevOk ? 1 : 0; max31 += 1;
  }
  out.criteria.push({ code: "3.1", title: "Provide information to document the incident", got: got31, max: max31, items: checks });

  out.total = out.criteria.reduce(function (s, x) { return s + x.got; }, 0);
  out.max   = out.criteria.reduce(function (s, x) { return s + x.max; }, 0);
  out.criteria.forEach(function (x) { x.met = x.max > 0 && (x.got / x.max) >= 0.75; });
  return out;
}

/* ------------------------------------------------------------------ */
/* SESSION NUMBER                                                      */
/* ------------------------------------------------------------------ */
var SESSION_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   /* no 0, O, 1, I, L */
function makeSessionNumber(crypto, now) {
  var parts = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Perth", year: "2-digit", month: "2-digit", day: "2-digit" })
    .formatToParts(now || new Date());
  var get = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
  var code = "";
  for (var i = 0; i < 5; i++) { code += SESSION_CHARS[crypto.randomInt(SESSION_CHARS.length)]; }
  return "SRT-" + get("year") + get("month") + get("day") + "-" + code;
}

function perthDateLabel(now) {
  return new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Perth", weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(now || new Date());
}

module.exports = {
  LEVELS: LEVELS, SCENARIOS: SCENARIOS, ACTIONS: ACTIONS, REPORTS: REPORTS,
  buildSession: buildSession, mark: mark, makeSessionNumber: makeSessionNumber,
  perthDateLabel: perthDateLabel, norm: norm
};
