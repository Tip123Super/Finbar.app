// Testi legali di Finbar. L'italiano è la versione di riferimento (ufficiale);
// le altre lingue sono traduzioni di cortesia per comodità di lettura.
export const LEGAL_UPDATED = "8 dicembre 2026";
// Versione dei testi: cambia a ogni aggiornamento e fa riaccettare Privacy e Termini a chi li aveva già accettati.
export const LEGAL_VERSION = "2026-12-08";

export const LEGAL_TEXT = {
  it: {
    note: null,
    privacyTitle: "Informativa sulla Privacy — Finbar",
    updated: "Ultimo aggiornamento: 8 dicembre 2026",
    privacy: [
      { h: "1. Titolare del trattamento e contatti", p: [
        "Il titolare del trattamento è Navzar Sobrab, con sede in Italia.",
        "Per qualsiasi domanda su questa informativa o per esercitare i diritti descritti nella sezione 9, è possibile contattare il titolare all'indirizzo: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Come funziona Finbar", p: [
        "Finbar è un'applicazione per la gestione delle finanze personali (entrate, uscite, categorie di spesa), utilizzabile tramite chat testuale, comando vocale o scansione di scontrini. L'uso dell'app non richiede la creazione di un account con email o password; puoi però, se vuoi, proteggere un singolo conto con una password facoltativa (vedi 3.7).",
        "I dati sono conservati sul tuo dispositivo (nel browser) e anche in un database cloud (Supabase), associati a un codice di sincronizzazione che Finbar genera automaticamente la prima volta che apri l'app. Il codice serve a ritrovare i tuoi dati su un altro dispositivo; non serve alcun account.",
        "Le notifiche push (un riepilogo giornaliero sul telefono, con avvisi facoltativi su scadenze e budget) sono una funzionalità facoltativa, disattivata per impostazione predefinita, che richiede la sincronizzazione.",
        "Finbar non è un istituto di credito, non accede a conti bancari e non fornisce consulenza finanziaria, fiscale o contabile.",
      ]},
      { h: "3. Categorie di dati trattati", p: [
        "3.1 Dati inseriti nell'app — Trattiamo i dati che inserisci volontariamente per usare Finbar: importi, date, categorie, descrizioni e note delle transazioni; scadenze e budget; nomi di conti/portafogli e relativi saldi; preferenze come lingua, valuta e tema grafico. Le note possono contenere informazioni personali: ti invitiamo a non inserire dati particolari (es. salute, opinioni politiche o religiose), tuoi o di terzi, che non siano necessari.",
        "3.2 Codice di sincronizzazione — Finbar genera automaticamente, la prima volta che apri l'app, un codice univoco che consente di accedere ai tuoi dati da altri dispositivi. Non è collegato al tuo nome o email — è salvato così come generato, senza hashing o cifratura aggiuntiva. Trattalo come una password: non esiste un sistema di recupero o reset, se lo perdi i dati sincronizzati restano inaccessibili. Ogni codice può contenere al massimo 500 KB di dati.",
        "3.3 Microfono (comando vocale) — L'audio viene elaborato dal motore di riconoscimento vocale del tuo browser/sistema operativo (es. Google o Apple). A seconda del browser, questo può comportare l'invio dell'audio ai server del fornitore. Non riceviamo né conserviamo noi le registrazioni.",
        "3.4 Fotocamera e scansione scontrini — L'immagine è analizzata interamente sul tuo dispositivo tramite Tesseract.js, senza essere mai inviata a server nostri o di terzi. Non viene salvata né trasmessa.",
        "3.5 Dati tecnici — Vercel (hosting) e Supabase (database) possono raccogliere dati tecnici standard (IP, browser, orario) per sicurezza e funzionamento. Finbar non utilizza cookie di profilazione, analytics o tracciamento di terze parti, né effettua profilazione o pubblicità comportamentale.",
        "3.6 Notifiche push (facoltative) — Se le attivi, salviamo su Supabase l'indirizzo di notifica del tuo dispositivo e le relative chiavi tecniche (fornite dal browser), la lingua dell'app, l'ora scelta, il fuso orario, le tue preferenze (ad esempio nascondere gli importi, ricevere o no gli avvisi su scadenze e budget), il codice di sincronizzazione collegato e la data dell'ultimo invio. Per comporre la notifica, il nostro server legge i dati del tuo wallet sincronizzato (conto attivo, movimenti del giorno precedente, saldo e, se attivi i relativi avvisi, le scadenze di oggi e di domani e i budget con le spese del periodo). Il messaggio viaggia cifrato attraverso il servizio di notifica del tuo browser/sistema (Google, Apple, Mozilla o Microsoft) e, se non attivi l'opzione per nasconderli, può mostrare gli importi sul blocco schermo. Le notifiche mostrano i dati del conto scelto anche se è protetto da password: per evitarlo usa l'opzione per nascondere gli importi.",
        "3.7 Password del conto (facoltativa) — Se proteggi un conto con una password, salviamo nei dati di quel conto solo un'impronta crittografica (hash con valore casuale) della password e del codice di recupero, mai la password o il codice in chiaro. Noi non possiamo conoscerli né recuperarli. L'impronta viene sincronizzata insieme agli altri dati del conto.",
      ]},
      { h: "4. Finalità e basi giuridiche", p: [
        "Fornire le funzionalità dell'app (transazioni, saldi) — base giuridica: esecuzione di un servizio richiesto dall'utente (art. 6.1.b GDPR).",
        "Salvataggio nel database cloud e sincronizzazione tra dispositivi — base giuridica: esecuzione del servizio offerto all'utente (art. 6.1.b GDPR).",
        "Sicurezza e prevenzione abusi — base giuridica: legittimo interesse alla sicurezza del servizio (art. 6.1.f GDPR).",
        "Migliorare il riconoscimento di categorie/parole (\"parole imparate\") — le parole imparate fanno parte dei dati del conto e vengono salvate e sincronizzate insieme a essi.",
        "Non usiamo i tuoi dati per pubblicità, non li vendiamo a terzi e non effettuiamo profilazione.",
        "Notifiche push (riepilogo giornaliero, scadenze e budget) — base giuridica: consenso (art. 6.1.a GDPR), che puoi revocare in qualsiasi momento disattivando l'interruttore in Impostazioni → Notifiche o bloccando le notifiche dal browser; la revoca non pregiudica la liceità del trattamento effettuato prima.",
      ]},
      { h: "5. Dove sono conservati i dati e con chi sono condivisi", p: [
        "In locale sul tuo dispositivo: la maggior parte dei dati è salvata nella memoria del browser. La cancellazione dei dati del sito o la disinstallazione possono renderli non recuperabili.",
        "Su Supabase (database cloud): i dati del tuo portafoglio sono ospitati nella regione eu-central-1 (Francoforte, Germania) — dentro lo Spazio Economico Europeo. Supabase agisce come responsabile del trattamento (supabase.com/legal/dpa, supabase.com/privacy).",
        "Su Vercel (hosting): società con sede negli Stati Uniti — trasferimento extra-SEE coperto dalle clausole contrattuali standard del loro DPA (vercel.com/legal/dpa, vercel.com/legal/privacy-policy).",
        "Servizi per i tassi di cambio (open.er-api.com e api.frankfurter.app): quando cambi la valuta di un conto, il tuo browser chiede i tassi direttamente a questi servizi, indicando soltanto le sigle delle valute. Come per qualsiasi sito, possono vedere dati tecnici standard come l'indirizzo IP; non ricevono importi, note o altri dati del tuo wallet.",
        "Servizi di notifica push di browser e sistemi operativi (Google, Apple, Mozilla, Microsoft): il messaggio, cifrato, transita dai loro server per arrivare al tuo dispositivo; possono vedere l'indirizzo di notifica e dati tecnici, ma non il contenuto. Alcuni hanno sede negli Stati Uniti: trasferimenti extra-SEE coperti dalle garanzie previste dai rispettivi fornitori. L'invio è eseguito da una funzione di Supabase che gira nella regione eu-central-1 (Francoforte).",
        "Non condividiamo i tuoi dati con terze parti per finalità di marketing.",
      ]},
      { h: "6. Cookie e tecnologie simili", p: [
        "Finbar usa la memoria locale del browser per dati e impostazioni. Non usiamo cookie di profilazione né tracciamento non tecnico. Eventuali introduzioni future comporteranno un aggiornamento di questa informativa.",
        "Finbar usa anche un service worker, una tecnologia tecnica del browser necessaria per il funzionamento offline e, se le attivi, per ricevere le notifiche push. Non è uno strumento di tracciamento.",
      ]},
      { h: "7. Per quanto tempo conserviamo i dati", p: [
        "I dati locali restano finché non li cancelli dall'app o dal browser, o disinstalli l'app. I dati sincronizzati restano su Supabase finché non li elimini attivamente o richiedi la cancellazione scrivendo a ns.spirituniversal@gmail.com. Nessuna cancellazione automatica per inattività.",
        "Fa eccezione l'iscrizione alle notifiche push: viene cancellata quando disattivi le notifiche o quando il servizio di notifica la segnala non più valida, e viene rimossa automaticamente se l'app non la rinnova da oltre 180 giorni.",
      ]},
      { h: "8. Sicurezza", p: [
        "Comunicazioni cifrate HTTPS/TLS e limite di 500 KB per codice di sincronizzazione, come misure contro usi anomali. Nessun sistema è sicuro al 100%: il codice di sincronizzazione è la chiave di accesso ai dati sul server: trattalo come una password. La password di un conto è un blocco all'interno dell'app che protegge da chi usa il tuo dispositivo; non cifra i dati.",
        "Accesso ai dati sul server: l'accesso al database è riservato al titolare e ai fornitori tecnici (Supabase) ed è protetto da credenziali. Il titolare non consulta il contenuto dei tuoi dati e non lo utilizza per alcuna finalità, salvo quanto strettamente necessario per risolvere un problema tecnico che ti riguarda, su tua richiesta, o per adempiere a obblighi di legge. Chiunque conosca il tuo codice di sincronizzazione può invece leggere e modificare i dati di quel portafoglio.",
      ]},
      { h: "9. I tuoi diritti", p: [
        "Se ti trovi nell'UE, hai diritto (GDPR) di: accedere ai tuoi dati; chiederne correzione o cancellazione; opporti al trattamento o chiederne la limitazione; ricevere i dati in formato portabile.",
        "Per esercitare questi diritti scrivi a: ns.spirituniversal@gmail.com. Rispondiamo di regola entro un mese.",
        "Hai diritto di proporre reclamo al Garante per la protezione dei dati personali (garanteprivacy.it) o all'autorità del tuo Paese.",
        "L'iscrizione alle notifiche non è collegata al tuo nome: per esercitare i diritti su di essa basta disattivare le notifiche nell'app, che ne cancella i dati; per altre richieste indicaci il codice di sincronizzazione.",
      ]},
      { h: "10. Minori", p: [
        "Finbar può essere utilizzata anche da minori. Poiché l'app non richiede un account e non ha alcun sistema di verifica dell'età, non siamo in grado di accertare tecnicamente l'età di chi la usa.",
        "Raccomandiamo che l'uso da parte di un minore avvenga con la supervisione di un genitore o di chi ne esercita la responsabilità genitoriale, che si assume la responsabilità delle scelte fatte nell'app.",
      ]},
      { h: "11. Modifiche a questa informativa", p: [
        "Potremo aggiornare questa informativa in futuro. Le modifiche rilevanti saranno segnalate nell'app.",
      ]},
      { h: "12. Contatti", p: ["Per domande: ns.spirituniversal@gmail.com."] },
    ],
    termsTitle: "Termini di Utilizzo — Finbar",
    terms: [
      { h: "1. Oggetto e accettazione", p: [
        "Questi Termini regolano l'accesso e l'uso di Finbar, sviluppata e gestita da Navzar Sobrab (\"Titolare\", \"noi\" o \"Finbar\"), con sede in Italia.",
        "Utilizzando Finbar, dichiari di aver letto e compreso i presenti Termini. Se non li accetti, non utilizzare l'app.",
        "L'Informativa sulla Privacy forma parte integrante di queste informazioni. Domande: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Descrizione del servizio", p: [
        "Finbar è uno strumento di organizzazione personale (entrate, uscite, categorie, scadenze, budget, conti/portafogli e saldi), tramite chat, comando vocale e scansione scontrini.",
        "Finbar non è un istituto di credito, un prestatore di servizi di pagamento, un intermediario finanziario o un consulente finanziario/fiscale/contabile, e non sostituisce un professionista qualificato.",
        "Le informazioni mostrate hanno finalità organizzativa: verifica sempre i dati prima di decisioni finanziarie.",
      ]},
      { h: "3. Accesso e requisiti tecnici", p: [
        "Sei responsabile di dispositivo, browser e connessione internet necessari. Alcune funzioni richiedono l'autorizzazione a microfono/fotocamera. Riconoscimento vocale e lettura scontrini possono dare risultati incompleti.",
        "Notifiche push (facoltative): sono un servizio informativo e non ne garantiamo la consegna, la puntualità o il contenuto, che dipendono da dispositivo, browser, sistema operativo, risparmio energetico e connessione. Su iPhone richiedono l'app aggiunta alla schermata Home. Possono mostrare importi sul blocco schermo: sei responsabile di chi può vedere il tuo dispositivo e puoi nasconderli dalle Impostazioni. Puoi disattivarle in qualsiasi momento. Gli avvisi su scadenze e budget sono solo promemoria: non vanno usati come unico strumento per rispettare pagamenti e scadenze.",
      ]},
      { h: "4. Uso locale, sincronizzazione e codice di sincronizzazione", p: [
        "Finbar conserva i dati localmente. Cancellazione dati/disinstallazione/perdita del dispositivo possono rendere i dati locali non recuperabili.",
        "I tuoi dati sono salvati anche online e si ritrovano su altri dispositivi tramite un codice generato automaticamente, da trattare come credenziale riservata: non condividerlo. Non è recuperabile in caso di smarrimento. Non siamo responsabili per accessi non autorizzati derivanti dalla perdita/condivisione del codice.",
        "Sei responsabile di verificare l'accuratezza dei dati e di fare eventuali backup, dato che l'app si basa principalmente sul salvataggio locale.",
        "La password di un conto (facoltativa) è un blocco nell'app: sei responsabile di conservare il codice di recupero, che ti viene mostrato una sola volta. Non possiamo recuperare né reimpostare la password o il codice: se li perdi entrambi, i dati di quel conto restano inaccessibili dall'app.",
      ]},
      { h: "5. Natura gratuita e \"as-is\" del servizio", p: [
        "Finbar è attualmente gratuita, fornita \"as-is\" e \"as-available\", senza garanzie di accuratezza o continuità, nei limiti consentiti dalla legge. Calcoli, categorizzazione e lettura scontrini possono contenere errori.",
      ]},
      { h: "6. Licenza d'uso", p: [
        "Licenza personale, limitata, non esclusiva, non trasferibile e revocabile per uso personale e lecito. Nessun trasferimento di proprietà su app/codice/marchio/contenuti. Vietati copia, distribuzione, reverse engineering salvo consentito dalla legge.",
      ]},
      { h: "7. Uso consentito e divieti", p: [
        "È vietato: usare l'app per attività illecite/fraudolente; accedere senza autorizzazione al codice di un altro utente o ai sistemi dei fornitori; interferire con sicurezza/funzionamento; introdurre malware o richieste automatizzate abusive; aggirare limiti tecnici o di sicurezza.",
      ]},
      { h: "8. Minori", p: [
        "Finbar può essere utilizzata anche da minori. L'app non prevede verifica dell'età. Raccomandiamo la supervisione di un genitore/tutore, che accetta questi Termini per conto del minore e se ne assume la responsabilità.",
      ]},
      { h: "9. Servizi di terze parti", p: [
        "Finbar si appoggia a Supabase (database), Vercel (hosting), ai servizi pubblici per i tassi di cambio (open.er-api.com, api.frankfurter.app) e ai motori di riconoscimento vocale del tuo browser/sistema. Non abbiamo controllo diretto su questi servizi.",
        "Per le notifiche push, se le attivi, Finbar si appoggia anche ai servizi di notifica dei browser e dei sistemi operativi (Google, Apple, Mozilla, Microsoft).",
      ]},
      { h: "10. Limitazione di responsabilità", p: [
        "Nei limiti di legge, il Titolare non risponde di danni diretti/indiretti derivanti da perdita dati, errori di calcolo/categorizzazione/lettura scontrini, interruzioni del servizio (incluse quelle di terze parti), decisioni finanziarie basate sui dati dell'app.",
        "Questa limitazione non si applica dove la responsabilità non sia esclusa dalla legge (dolo, colpa grave, danno alla persona). Se agisci da consumatore, i tuoi diritti imperativi restano salvi.",
      ]},
      { h: "11. Modifiche al servizio", p: [
        "Possiamo modificare, sospendere o interrompere l'app quando necessario, con preavviso quando ragionevolmente possibile.",
      ]},
      { h: "12. Modifiche ai termini", p: [
        "Potremo aggiornare questi Termini in futuro, con avviso nell'app per modifiche rilevanti. L'uso continuato implica accettazione, nei limiti di legge.",
      ]},
      { h: "13. Legge applicabile e foro competente", p: [
        "Legge italiana. Se agisci da consumatore, resta fermo il foro del consumatore (Codice del Consumo, D.Lgs. 206/2005) e le norme UE, non derogabile da questa clausola. Per ogni altra controversia, foro secondo le norme ordinarie del Codice di procedura civile italiano.",
      ]},
      { h: "14. Disposizioni finali", p: [
        "Se una disposizione risultasse invalida, le restanti restano efficaci nella misura consentita dalla legge.",
      ]},
      { h: "15. Contatti", p: ["Domande: ns.spirituniversal@gmail.com. Titolare: Navzar Sobrab, Italia."] },
    ],
  },

  en: {
    note: "This English version is a courtesy translation. The Italian version is the authoritative reference; in case of discrepancy, the Italian version prevails.",
    privacyTitle: "Privacy Policy — Finbar",
    updated: "Last updated: December 8, 2026",
    privacy: [
      { h: "1. Data Controller and Contacts", p: [
        "The data controller is Navzar Sobrab, based in Italy.",
        "For any question about this policy, or to exercise the rights in section 9, contact: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. How Finbar Works", p: [
        "Finbar is a personal finance app (income, expenses, spending categories), usable via text chat, voice command, or receipt scanning. No account with email/password is required; you can, however, optionally protect a single account with a password (see 3.7).",
        "Data is stored on your device (in your browser) and also in a cloud database (Supabase), linked to a sync code that Finbar generates automatically the first time you open the app. The code lets you find your data again on another device; no account is needed.",
        "Push notifications (a daily recap on your phone, with optional alerts about due dates and budgets) are an optional feature, off by default, that requires sync.",
        "Finbar is not a credit institution, does not access bank accounts, and does not give financial, tax or accounting advice.",
      ]},
      { h: "3. Categories of Data Processed", p: [
        "3.1 Data you enter — amounts, dates, categories, descriptions and notes of transactions; due dates and budgets; account/wallet names and balances; preferences like language, currency and theme. Notes may contain personal information — avoid entering special category data (health, political or religious views), yours or others', that isn't necessary.",
        "3.2 Sync code — a unique code, generated automatically the first time you open the app, that lets you access your data from other devices. Not linked to your name/email — stored as generated, without extra hashing or encryption. Treat it like a password: there is no recovery/reset system, if lost synced data stays inaccessible. Each code can hold up to 500 KB of data.",
        "3.3 Microphone (voice command) — audio is processed by your browser/OS's built-in speech engine (e.g. Google or Apple). Depending on the browser, this may send audio to that provider's servers. We do not receive or store recordings.",
        "3.4 Camera and receipt scanning — the image is analyzed entirely on your device via Tesseract.js, never sent to our servers or third parties. Not saved or transmitted.",
        "3.5 Technical data — Vercel (hosting) and Supabase (database) may collect standard technical data (IP, browser, time) for security and operation. Finbar uses no profiling cookies, analytics, or third-party tracking, and does not profile users or run behavioral ads.",
        "3.6 Push notifications (optional) — If you turn them on, we store on Supabase your device’s notification address and its technical keys (provided by the browser), the app language, the chosen time, your time zone, your preferences (for example hiding amounts, or whether you want due-date and budget alerts), the linked sync code and the date of the last send. To compose the notification, our server reads the data of your synced wallet (active account, the previous day’s transactions, balance and, if you turn on the related alerts, today’s and tomorrow’s due dates and your budgets with the period’s spending). The message travels encrypted through the notification service of your browser/system (Google, Apple, Mozilla or Microsoft) and, unless you turn on the option to hide them, it may show amounts on the lock screen. Notifications show the data of the chosen account even if it is protected by a password: to avoid this, use the option to hide amounts.",
        "3.7 Account password (optional) — If you protect an account with a password, we store in that account’s data only a cryptographic fingerprint (a salted hash) of the password and of the recovery code, never the password or the code in clear text. We cannot know or recover them. The fingerprint is synced along with the account’s other data.",
      ]},
      { h: "4. Purposes and Legal Bases", p: [
        "Providing app features (transactions, balances) — legal basis: performance of a service requested by the user (Art. 6.1.b GDPR).",
        "Saving to the cloud database and syncing across devices — legal basis: performance of the service offered to the user (Art. 6.1.b GDPR).",
        "Security and abuse prevention — legal basis: legitimate interest in service security (Art. 6.1.f GDPR).",
        "Improving category/word recognition (\"learned words\") — learned words are part of the account’s data and are saved and synced along with it.",
        "We do not use your data for advertising, sell it to third parties, or profile you.",
        "Push notifications (daily recap, due dates and budgets) — legal basis: consent (Art. 6(1)(a) GDPR), which you can withdraw at any time by turning the switch off in Settings → Notifications or by blocking notifications in the browser; withdrawal does not affect the lawfulness of processing carried out before.",
      ]},
      { h: "5. Where Data Is Stored and Shared", p: [
        "Locally on your device: most data is stored in browser memory. Clearing site data or uninstalling may make it unrecoverable.",
        "On Supabase (cloud database): your wallet’s data is hosted in region eu-central-1 (Frankfurt, Germany) — within the EEA. Supabase acts as processor (supabase.com/legal/dpa, supabase.com/privacy).",
        "On Vercel (hosting): a US-based company — transfer outside the EEA covered by standard contractual clauses in their DPA (vercel.com/legal/dpa, vercel.com/legal/privacy-policy).",
        "Exchange-rate services (open.er-api.com and api.frankfurter.app): when you change an account's currency, your browser requests the rates directly from these services, sending only the currency codes. As with any website, they can see standard technical data such as your IP address; they do not receive amounts, notes or any other wallet data.",
        "Browser and operating-system push services (Google, Apple, Mozilla, Microsoft): the encrypted message passes through their servers to reach your device; they can see the notification address and technical data, but not the content. Some are based in the United States: transfers outside the EEA are covered by the safeguards of the respective providers. Sending is performed by a Supabase function running in the eu-central-1 region (Frankfurt).",
        "We do not share your data with third parties for marketing.",
      ]},
      { h: "6. Cookies and Similar Technologies", p: [
        "Finbar uses browser local storage for data and settings. We use no profiling cookies or non-technical tracking. Any future changes will update this policy.",
        "Finbar also uses a service worker, a technical browser feature needed for offline use and, if you turn them on, to receive push notifications. It is not a tracking tool.",
      ]},
      { h: "7. How Long We Keep Data", p: [
        "Local data stays until you delete it from the app/browser or uninstall. Synced data stays on Supabase until you actively delete it or request deletion at ns.spirituniversal@gmail.com. No automatic deletion for inactivity.",
        "Push notification registrations are an exception: they are deleted when you turn notifications off or when the notification service reports them as no longer valid, and they are removed automatically if the app has not renewed them for over 180 days.",
      ]},
      { h: "8. Security", p: [
        "Encrypted HTTPS/TLS connections and a 500 KB limit per sync code, as safeguards. No system is 100% secure: the sync code is the access key to your data on the server — treat it like a password. An account password is a lock inside the app that protects against anyone using your device; it does not encrypt your data.",
        "Access to data on the server: access to the database is limited to the operator and technical providers (Supabase) and is protected by credentials. The operator does not look at the content of your data and does not use it for any purpose, except as strictly necessary to fix a technical problem concerning you, at your request, or to comply with legal obligations. Anyone who knows your sync code, however, can read and change the data of that wallet.",
      ]},
      { h: "9. Your Rights", p: [
        "If in the EU, under GDPR you may: access your data; request correction or deletion; object to or restrict processing; receive data in portable format.",
        "Exercise these rights at: ns.spirituniversal@gmail.com. We generally respond within one month.",
        "You may lodge a complaint with the Italian Data Protection Authority (garanteprivacy.it) or your country's authority.",
        "A notification registration is not linked to your name: to exercise your rights over it, simply turn notifications off in the app, which deletes its data; for other requests, tell us your sync code.",
      ]},
      { h: "10. Minors", p: [
        "Finbar can also be used by minors. Since the app requires no account and has no age verification, we cannot technically confirm a user's age.",
        "We recommend use by a minor happen under a parent's/guardian's supervision, who takes responsibility for choices made in the app.",
      ]},
      { h: "11. Changes to This Policy", p: ["We may update this policy; material changes will be flagged in the app."] },
      { h: "12. Contact", p: ["Questions: ns.spirituniversal@gmail.com."] },
    ],
    termsTitle: "Terms of Use — Finbar",
    terms: [
      { h: "1. Purpose and Acceptance", p: [
        "These Terms govern access to and use of Finbar, developed and operated by Navzar Sobrab (\"Controller\", \"we\" or \"Finbar\"), based in Italy.",
        "By using Finbar you declare you have read and understood these Terms. If you do not accept them, do not use the app.",
        "The Privacy Policy is an integral part of this information. Questions: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Description of the Service", p: [
        "Finbar is a personal organization tool (income, expenses, categories, due dates, budgets, accounts/wallets, balances) via chat, voice command and receipt scanning.",
        "Finbar is not a credit institution, payment provider, financial intermediary, or financial/tax/accounting advisor, and does not replace a qualified professional.",
        "Information shown is for organizational purposes only: always verify data before financial decisions.",
      ]},
      { h: "3. Access and Technical Requirements", p: [
        "You are responsible for a compatible device, browser and internet connection. Some features need microphone/camera permission. Voice recognition and receipt reading may be incomplete.",
        "Push notifications (optional): they are an informational service and we do not guarantee their delivery, timeliness or content, which depend on your device, browser, operating system, battery saving and connection. On iPhone they require the app to be added to the Home Screen. They may show amounts on the lock screen: you are responsible for who can see your device, and you can hide amounts in Settings. You can turn them off at any time. Due-date and budget alerts are reminders only: do not rely on them as your only way to meet payments and deadlines.",
      ]},
      { h: "4. Local Use, Syncing and Sync Code", p: [
        "Finbar stores data locally. Clearing data/uninstalling/losing your device may make local data unrecoverable.",
        "Your data is also saved online and can be found again on other devices through a code generated automatically, to be treated as confidential: do not share it. Not recoverable if lost. We are not liable for unauthorized access from your loss/sharing of the code.",
        "You are responsible for verifying data accuracy and backing up your data, since the app relies mainly on local storage.",
        "An account password (optional) is a lock inside the app: you are responsible for keeping the recovery code, which is shown only once. We cannot recover or reset the password or the code: if you lose both, that account’s data stays inaccessible from the app.",
      ]},
      { h: "5. Free and \"As-Is\" Nature of the Service", p: [
        "Finbar is currently free, provided \"as-is\" and \"as-available\", without accuracy/continuity warranties, to the extent permitted by law. Calculations, categorization and receipt reading may contain errors.",
      ]},
      { h: "6. License to Use", p: [
        "Personal, limited, non-exclusive, non-transferable, revocable license for personal lawful use. No ownership transfer of app/code/trademark/content. Copying, distribution, reverse engineering prohibited except as allowed by law.",
      ]},
      { h: "7. Permitted Use and Prohibitions", p: [
        "Prohibited: unlawful/fraudulent use; unauthorized access to another user's code or provider systems; interfering with security/operation; introducing malware or abusive automated requests; bypassing technical/security limits.",
      ]},
      { h: "8. Minors", p: [
        "Finbar can also be used by minors. No age verification exists. We recommend supervision by a parent/guardian, who accepts these Terms on the minor's behalf and takes responsibility.",
      ]},
      { h: "9. Third-Party Services", p: [
        "Finbar relies on Supabase (database), Vercel (hosting), public exchange-rate services (open.er-api.com, api.frankfurter.app), and your browser's/OS's speech recognition. We have no direct control over these services.",
        "For push notifications, if you turn them on, Finbar also relies on the notification services of browsers and operating systems (Google, Apple, Mozilla, Microsoft).",
      ]},
      { h: "10. Limitation of Liability", p: [
        "To the extent permitted by law, the Controller is not liable for damages from data loss, calculation/categorization/receipt-reading errors, service interruptions (including third-party ones), or financial decisions based on app data.",
        "This does not apply where liability cannot be excluded by law (willful misconduct, gross negligence, personal injury). If you act as a consumer, your mandatory rights remain fully in force.",
      ]},
      { h: "11. Changes to the Service", p: ["We may modify, suspend or discontinue the app when necessary, with notice when reasonably possible."] },
      { h: "12. Changes to These Terms", p: ["We may update these Terms, with in-app notice for material changes. Continued use implies acceptance, to the extent permitted by law."] },
      { h: "13. Governing Law and Jurisdiction", p: [
        "Italian law applies. If you act as a consumer, the consumer forum (Italian Consumer Code, Legislative Decree 206/2005) and applicable EU rules remain unaffected. For other disputes, jurisdiction follows the ordinary rules of the Italian Code of Civil Procedure.",
      ]},
      { h: "14. Final Provisions", p: ["If a provision is invalid, the remaining ones stay effective as permitted by law."] },
      { h: "15. Contact", p: ["Questions: ns.spirituniversal@gmail.com. Controller: Navzar Sobrab, Italy."] },
    ],
  },

  ro: {
    note: "Această versiune în limba română este o traducere de curtoazie. Versiunea în italiană este versiunea de referință; în caz de neconcordanță, prevalează versiunea în italiană.",
    privacyTitle: "Politica de Confidențialitate — Finbar",
    updated: "Ultima actualizare: 8 decembrie 2026",
    privacy: [
      { h: "1. Operatorul de date și contacte", p: [
        "Operatorul de date este Navzar Sobrab, cu sediul în Italia.",
        "Pentru întrebări sau pentru exercitarea drepturilor din secțiunea 9: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Cum funcționează Finbar", p: [
        "Finbar este o aplicație pentru gestionarea finanțelor personale, utilizabilă prin chat text, comandă vocală sau scanarea bonurilor. Nu necesită cont cu e-mail/parolă; poți însă, dacă vrei, să protejezi un singur cont cu o parolă facultativă (vezi 3.7).",
        "Datele sunt stocate pe dispozitivul tău și într-o bază de date cloud (Supabase), asociate unui cod de sincronizare pe care Finbar îl generează automat la prima deschidere a aplicației. Codul servește la regăsirea datelor pe alt dispozitiv; nu este necesar niciun cont.",
        "Notificările push (un rezumat zilnic pe telefon, cu avertizări opționale despre scadențe și bugete) sunt o funcționalitate opțională, dezactivată implicit, care necesită sincronizarea.",
        "Finbar nu este instituție de credit, nu accesează conturi bancare și nu oferă consultanță financiară, fiscală sau contabilă.",
      ]},
      { h: "3. Categorii de date prelucrate", p: [
        "3.1 Date introduse — sume, date, categorii, descrieri și note ale tranzacțiilor; scadențe și bugete; nume conturi/portofele și solduri; preferințe (limbă, monedă, temă). Notele pot conține informații personale — evită date speciale (sănătate, opinii politice/religioase) inutile.",
        "3.2 Codul de sincronizare — generat automat la prima deschidere a aplicației; permite accesul de pe alte dispozitive. Nu e asociat numelui/e-mailului — salvat ca atare, fără hashing/criptare suplimentară. Tratează-l ca o parolă: nu există recuperare/resetare; dacă îl pierzi, datele rămân inaccesibile. Maximum 500 KB per cod.",
        "3.3 Microfonul — sunetul e procesat de motorul de recunoaștere vocală al browserului/SO (ex. Google/Apple), care poate trimite audio pe serverele proprii. Nu primim/stocăm noi înregistrările.",
        "3.4 Camera și scanarea bonurilor — imaginea e analizată integral pe dispozitiv (Tesseract.js), fără a fi trimisă vreodată. Nu e salvată.",
        "3.5 Date tehnice — Vercel (găzduire) și Supabase pot colecta date tehnice standard. Finbar nu folosește cookie-uri de profilare, analytics sau urmărire terță, nu face profilare sau publicitate comportamentală.",
        "3.6 Notificări push (opționale) — Dacă le activezi, salvăm pe Supabase adresa de notificare a dispozitivului tău și cheile tehnice aferente (furnizate de browser), limba aplicației, ora aleasă, fusul orar, preferințele tale (de exemplu ascunderea sumelor sau primirea avertizărilor despre scadențe și bugete), codul de sincronizare asociat și data ultimei trimiteri. Pentru a compune notificarea, serverul nostru citește datele portofelului tău sincronizat (contul activ, mișcările din ziua precedentă, soldul și, dacă activezi avertizările respective, scadențele de azi și de mâine și bugetele cu cheltuielile perioadei). Mesajul circulă criptat prin serviciul de notificări al browserului/sistemului tău (Google, Apple, Mozilla sau Microsoft) și, dacă nu activezi opțiunea de a le ascunde, poate afișa sumele pe ecranul de blocare. Notificările arată datele contului ales chiar dacă este protejat cu parolă: ca să eviți asta, folosește opțiunea de ascundere a sumelor.",
        "3.7 Parola contului (facultativă) — Dacă protejezi un cont cu o parolă, salvăm în datele acelui cont doar o amprentă criptografică (hash cu valoare aleatoare) a parolei și a codului de recuperare, niciodată parola sau codul în clar. Nu le putem cunoaște și nici recupera. Amprenta se sincronizează împreună cu celelalte date ale contului.",
      ]},
      { h: "4. Scopuri și temeiuri juridice", p: [
        "Funcțiile aplicației — temei: executarea unui serviciu solicitat (art. 6.1.b GDPR).",
        "Salvare în baza de date cloud și sincronizare între dispozitive — temei: executarea serviciului oferit utilizatorului (art. 6.1.b GDPR).",
        "Securitate — temei: interesul legitim privind securitatea (art. 6.1.f GDPR).",
        "Nu folosim datele tale pentru publicitate, nu le vindem, nu facem profilare.",
        "Notificări push (rezumat zilnic, scadențe și bugete) — temei juridic: consimțământul (art. 6 alin. 1 lit. a GDPR), pe care îl poți retrage oricând dezactivând comutatorul din Setări → Notificări sau blocând notificările din browser; retragerea nu afectează legalitatea prelucrării efectuate anterior.",
      ]},
      { h: "5. Unde sunt păstrate și partajate datele", p: [
        "Local: majoritatea datelor sunt în memoria browserului.",
        "Pe Supabase: regiunea eu-central-1 (Frankfurt) — în SEE. Supabase e persoană împuternicită (supabase.com/legal/dpa).",
        "Pe Vercel: companie din SUA — transfer în afara SEE acoperit de clauzele contractuale standard (vercel.com/legal/dpa).",
        "Servicii pentru cursul valutar (open.er-api.com și api.frankfurter.app): când schimbi moneda unui cont, browserul tău cere cursurile direct acestor servicii, trimițând doar codurile monedelor. Ca orice site, pot vedea date tehnice standard, precum adresa IP; nu primesc sume, note sau alte date din portofelul tău.",
        "Serviciile de notificări push ale browserelor și sistemelor de operare (Google, Apple, Mozilla, Microsoft): mesajul, criptat, trece prin serverele lor pentru a ajunge la dispozitivul tău; pot vedea adresa de notificare și date tehnice, dar nu conținutul. Unele au sediul în Statele Unite: transferurile în afara SEE sunt acoperite de garanțiile furnizorilor respectivi. Trimiterea este realizată de o funcție Supabase care rulează în regiunea eu-central-1 (Frankfurt).",
        "Nu partajăm datele cu terți în scop de marketing.",
      ]},
      { h: "6. Cookie-uri", p: ["Folosim doar stocare locală, fără cookie-uri de profilare sau urmărire.", "Finbar folosește și un service worker, o tehnologie tehnică a browserului necesară pentru funcționarea offline și, dacă le activezi, pentru primirea notificărilor push. Nu este un instrument de urmărire."] },
      { h: "7. Cât timp păstrăm datele", p: ["Local: până la ștergere/dezinstalare. Pe Supabase: până la ștergere activă sau cerere la ns.spirituniversal@gmail.com.", "Fac excepție înregistrările pentru notificări push: sunt șterse când dezactivezi notificările sau când serviciul de notificări le raportează ca nemaifiind valide și sunt eliminate automat dacă aplicația nu le reînnoiește de peste 180 de zile."] },
      { h: "8. Securitate", p: ["Conexiuni HTTPS/TLS și limită de 500 KB per cod. Codul de sincronizare este cheia de acces la datele de pe server — tratează-l ca o parolă. Parola unui cont este un blocaj în aplicație care protejează de cei care folosesc dispozitivul tău; nu criptează datele.", "Accesul la datele de pe server: accesul la baza de date este rezervat titularului și furnizorilor tehnici (Supabase) și este protejat prin credențiale. Titularul nu consultă conținutul datelor tale și nu îl folosește pentru niciun scop, cu excepția celor strict necesare pentru rezolvarea unei probleme tehnice care te privește, la cererea ta, sau pentru respectarea obligațiilor legale. Oricine cunoaște codul tău de sincronizare poate însă citi și modifica datele acelui portofel."] },
      { h: "9. Drepturile tale", p: [
        "Conform GDPR: acces, corectare, ștergere, opoziție/restricționare, portabilitate.",
        "Scrie la: ns.spirituniversal@gmail.com. Poți depune plângere la Garante per la protezione dei dati personali sau autoritatea din țara ta.",
        "Înregistrarea pentru notificări nu este legată de numele tău: pentru a-ți exercita drepturile asupra ei este suficient să dezactivezi notificările în aplicație, ceea ce șterge datele; pentru alte solicitări, indică-ne codul de sincronizare.",
      ]},
      { h: "10. Minori", p: ["Finbar poate fi utilizată de minori. Nu există verificare tehnică a vârstei — recomandăm supravegherea unui părinte/tutore, care își asumă responsabilitatea."] },
      { h: "11. Modificări", p: ["Actualizările relevante vor fi semnalate în aplicație."] },
      { h: "12. Contact", p: ["ns.spirituniversal@gmail.com."] },
    ],
    termsTitle: "Termeni de Utilizare — Finbar",
    terms: [
      { h: "1. Obiect și acceptare", p: [
        "Acești Termeni reglementează utilizarea Finbar, dezvoltată de Navzar Sobrab (\"Operator\", \"noi\"), cu sediul în Italia.",
        "Folosind Finbar, accepți acești Termeni. Politica de Confidențialitate face parte integrantă. Întrebări: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Descrierea serviciului", p: [
        "Finbar e un instrument de organizare personală (venituri, cheltuieli, categorii, scadențe, bugete, conturi, solduri). Nu e instituție de credit, furnizor de plăți sau consultant financiar/fiscal/contabil.",
      ]},
      { h: "3. Acces și cerințe tehnice", p: ["Ești responsabil de dispozitiv/browser/conexiune. Recunoașterea vocală și citirea bonurilor pot fi incomplete.", "Notificări push (opționale): sunt un serviciu informativ și nu garantăm livrarea, promptitudinea sau conținutul lor, care depind de dispozitiv, browser, sistem de operare, economisirea bateriei și conexiune. Pe iPhone necesită aplicația adăugată pe ecranul principal. Pot afișa sume pe ecranul de blocare: ești responsabil pentru cine îți poate vedea dispozitivul și poți ascunde sumele din Setări. Le poți dezactiva oricând. Avertizările despre scadențe și bugete sunt doar memento-uri: nu te baza pe ele ca unic mijloc de a respecta plățile și termenele."] },
      { h: "4. Utilizare locală, sincronizare și cod", p: [
        "Datele locale pot deveni irecuperabile la ștergere/dezinstalare. Codul de sincronizare (generat automat) e o credențială confidențială, nerecuperabilă dacă se pierde — nu suntem responsabili pentru accesul neautorizat rezultat.",
        "Ești responsabil de verificarea datelor și backup, aplicația bazându-se în principal pe stocarea locală.",
        "Parola unui cont (facultativă) este un blocaj în aplicație: ești responsabil să păstrezi codul de recuperare, afișat o singură dată. Nu putem recupera sau reseta parola ori codul: dacă le pierzi pe amândouă, datele acelui cont rămân inaccesibile din aplicație.",
      ]},
      { h: "5. Natura gratuită și \"as-is\"", p: ["Finbar e gratuită, oferită \"ca atare\", fără garanții de acuratețe/continuitate, în limitele legii. Pot exista erori de calcul/citire."] },
      { h: "6. Licența de utilizare", p: ["Licență personală, limitată, revocabilă. Fără transfer de proprietate. Interzise copierea, distribuirea, ingineria inversă, cu excepțiile legale."] },
      { h: "7. Utilizare permisă și interdicții", p: ["Interzis: activități ilegale, acces neautorizat, interferență cu securitatea, malware, ocolirea măsurilor de securitate."] },
      { h: "8. Minori", p: ["Finbar poate fi utilizată de minori, fără verificare a vârstei. Recomandăm supravegherea unui părinte/tutore, care acceptă Termenii în numele minorului."] },
      { h: "9. Servicii terțe", p: ["Supabase, Vercel, serviciile publice de curs valutar (open.er-api.com, api.frankfurter.app) și motoarele de recunoaștere vocală ale browserului — fără control direct din partea noastră.", "Pentru notificările push, dacă le activezi, Finbar se bazează și pe serviciile de notificări ale browserelor și sistemelor de operare (Google, Apple, Mozilla, Microsoft)."] },
      { h: "10. Limitarea răspunderii", p: [
        "În limitele legii, Operatorul nu răspunde pentru pierderi de date, erori, întreruperi ale serviciului sau decizii financiare bazate pe date din aplicație.",
        "Limitarea nu se aplică unde răspunderea nu poate fi exclusă (dol, culpă gravă). Drepturile consumatorului rămân valabile.",
      ]},
      { h: "11. Modificări ale serviciului", p: ["Putem modifica/suspenda aplicația cu preaviz rezonabil."] },
      { h: "12. Modificări ale Termenilor", p: ["Actualizări posibile, cu notificare pentru schimbări relevante."] },
      { h: "13. Legea aplicabilă și instanța competentă", p: ["Legea italiană. Pentru consumatori, instanța competentă conform Codului Consumului italian rămâne valabilă. Alte litigii — conform Codului de procedură civilă italian."] },
      { h: "14. Dispoziții finale", p: ["Prevederile nevalide nu afectează valabilitatea celorlalte."] },
      { h: "15. Contact", p: ["ns.spirituniversal@gmail.com. Operator: Navzar Sobrab, Italia."] },
    ],
  },

  ru: {
    note: "Данная русская версия является переводом для удобства пользователей. Официальной версией является итальянская; в случае расхождений она имеет преимущественную силу.",
    privacyTitle: "Политика конфиденциальности — Finbar",
    updated: "Последнее обновление: 8 декабря 2026 г.",
    privacy: [
      { h: "1. Оператор данных и контакты", p: [
        "Оператор — Navzar Sobrab, Италия.",
        "Вопросы и реализация прав из раздела 9: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Как работает Finbar", p: [
        "Finbar — приложение для управления личными финансами через чат, голос или сканирование чеков. Учётная запись не требуется; при желании можно защитить отдельный счёт необязательным паролем (см. 3.7).",
        "Данные хранятся на вашем устройстве и в облачной базе данных (Supabase), связанные с кодом синхронизации, который Finbar создаёт автоматически при первом открытии. Код нужен, чтобы найти данные на другом устройстве; учётная запись не требуется.",
        "Push-уведомления (ежедневная сводка на телефоне с необязательными напоминаниями о платежах и бюджетах) — необязательная функция, по умолчанию отключена и требующая синхронизации.",
        "Finbar не является кредитной организацией и не даёт финансовых консультаций.",
      ]},
      { h: "3. Категории обрабатываемых данных", p: [
        "3.1 Вводимые данные — суммы, даты, категории, заметки; платежи по срокам и бюджеты; названия счетов и балансы; настройки. Не вводите ненужные особые категории данных.",
        "3.2 Код синхронизации — технический идентификатор, создаётся автоматически при первом открытии, хранится как есть, без хеширования. Относитесь как к паролю: восстановления нет, максимум 500 КБ на код.",
        "3.3 Микрофон — обрабатывается движком браузера/ОС, может отправлять аудио поставщику. Мы не храним записи.",
        "3.4 Камера и сканирование чеков — обработка полностью на устройстве (Tesseract.js), без передачи изображений.",
        "3.5 Технические данные — Vercel и Supabase могут собирать стандартные технические данные. Аналитика и трекинг третьих сторон не используются.",
        "3.6 Push-уведомления (необязательные) — Если вы их включите, мы сохраняем в Supabase адрес уведомлений вашего устройства и связанные технические ключи (предоставляются браузером), язык приложения, выбранное время, часовой пояс, ваши настройки (например, скрытие сумм или получение напоминаний о платежах и бюджетах), связанный код синхронизации и дату последней отправки. Чтобы составить уведомление, наш сервер читает данные вашего синхронизированного кошелька (активный счёт, операции за предыдущий день, баланс и, если вы включите соответствующие напоминания, платежи на сегодня и завтра и бюджеты с расходами за период). Сообщение передаётся в зашифрованном виде через сервис уведомлений вашего браузера/системы (Google, Apple, Mozilla или Microsoft) и, если вы не включили скрытие сумм, может показывать суммы на экране блокировки. Уведомления показывают данные выбранного счёта, даже если он защищён паролем: чтобы этого избежать, включите скрытие сумм.",
        "3.7 Пароль счёта (необязательно) — Если вы защищаете счёт паролем, мы сохраняем в данных этого счёта только криптографический «отпечаток» (хэш со случайной солью) пароля и кода восстановления, но никогда не сам пароль или код. Мы не можем их узнать или восстановить. Отпечаток синхронизируется вместе с остальными данными счёта.",
      ]},
      { h: "4. Цели и правовые основания", p: [
        "Функции приложения и синхронизация — исполнение услуги (ст. 6.1.b GDPR). Безопасность — законный интерес (ст. 6.1.f GDPR).",
        "Мы не используем данные для рекламы и не продаём их.",
        "Push-уведомления (ежедневная сводка, платежи и бюджеты) — правовое основание: согласие (ст. 6(1)(a) GDPR), которое можно отозвать в любой момент, выключив переключатель в Настройки → Уведомления или заблокировав уведомления в браузере; отзыв не влияет на законность обработки, проведённой до него.",
      ]},
      { h: "5. Где хранятся и передаются данные", p: [
        "Локально: в памяти браузера. На Supabase: регион eu-central-1 (Франкфурт) — в ЕЭЗ. На Vercel: компания из США, передача по DPA со стандартными договорными положениями.",
        "Сервисы курсов валют (open.er-api.com и api.frankfurter.app): при смене валюты счёта ваш браузер запрашивает курсы напрямую у этих сервисов, передавая только коды валют. Как любой сайт, они могут видеть стандартные технические данные, например IP-адрес; суммы, заметки и другие данные кошелька они не получают.",
        "Сервисы push-уведомлений браузеров и операционных систем (Google, Apple, Mozilla, Microsoft): зашифрованное сообщение проходит через их серверы, чтобы попасть на ваше устройство; они видят адрес уведомлений и технические данные, но не содержимое. Некоторые находятся в США: передача за пределы ЕЭП покрывается гарантиями соответствующих поставщиков. Отправку выполняет функция Supabase, работающая в регионе eu-central-1 (Франкфурт).",
        "Данные не передаются третьим лицам в маркетинговых целях.",
      ]},
      { h: "6. Файлы cookie", p: ["Используется только локальное хранилище, без профилирующих cookie.", "Finbar также использует service worker — техническую возможность браузера, необходимую для работы офлайн и, если вы их включите, для получения push-уведомлений. Это не инструмент отслеживания."] },
      { h: "7. Сроки хранения", p: ["Локально — до удаления. На Supabase — до удаления или запроса на ns.spirituniversal@gmail.com.", "Исключение — подписка на push-уведомления: она удаляется, когда вы отключаете уведомления или когда сервис уведомлений сообщает, что она недействительна, и автоматически удаляется, если приложение не обновляло её более 180 дней."] },
      { h: "8. Безопасность", p: ["HTTPS/TLS и лимит 500 КБ на код. Код синхронизации — ключ доступа к вашим данным на сервере; храните его как пароль. Пароль счёта — это блокировка внутри приложения, защищающая от тех, кто пользуется вашим устройством; данные он не шифрует.", "Доступ к данным на сервере: доступ к базе данных ограничен оператором и техническими поставщиками (Supabase) и защищён учётными данными. Оператор не просматривает содержимое ваших данных и не использует его ни для каких целей, кроме строго необходимого для решения связанной с вами технической проблемы по вашей просьбе или для выполнения требований закона. Однако любой, кто знает ваш код синхронизации, может читать и изменять данные этого кошелька."] },
      { h: "9. Ваши права", p: ["По GDPR: доступ, исправление, удаление, возражение, переносимость. Пишите: ns.spirituniversal@gmail.com. Жалобы — в Garante per la protezione dei dati personali или орган вашей страны.", "Подписка на уведомления не связана с вашим именем: чтобы реализовать свои права в отношении неё, достаточно отключить уведомления в приложении — данные будут удалены; по другим вопросам укажите нам свой код синхронизации."] },
      { h: "10. Несовершеннолетние", p: ["Finbar доступна несовершеннолетним, без проверки возраста — рекомендуем присмотр родителя/опекуна."] },
      { h: "11. Изменения политики", p: ["Существенные изменения будут отмечены в приложении."] },
      { h: "12. Контакты", p: ["ns.spirituniversal@gmail.com."] },
    ],
    termsTitle: "Условия использования — Finbar",
    terms: [
      { h: "1. Предмет и принятие", p: [
        "Условия регулируют использование Finbar, разработанного Navzar Sobrab («Оператор», «мы»), Италия.",
        "Используя Finbar, вы принимаете Условия. Политика конфиденциальности — их часть. Вопросы: ns.spirituniversal@gmail.com.",
      ]},
      { h: "2. Описание сервиса", p: ["Finbar — инструмент личной организации финансов (доходы, расходы, категории, платежи по срокам, бюджеты, счета, балансы). Не является кредитной организацией или финансовым консультантом."] },
      { h: "3. Доступ и технические требования", p: ["Вы отвечаете за устройство/браузер/интернет. Распознавание речи и чтение чеков могут быть неполными.", "Push-уведомления (необязательные): это информационный сервис, и мы не гарантируем их доставку, своевременность или содержание, которые зависят от устройства, браузера, операционной системы, режима энергосбережения и соединения. На iPhone требуется приложение, добавленное на экран «Домой». Они могут показывать суммы на экране блокировки: вы сами отвечаете за то, кто может видеть ваше устройство, а суммы можно скрыть в Настройках. Вы можете отключить их в любой момент. Напоминания о платежах и бюджетах — лишь напоминания: не полагайтесь на них как на единственный способ соблюдать платежи и сроки."] },
      { h: "4. Локальное использование и код синхронизации", p: [
        "Локальные данные могут быть безвозвратно утеряны при удалении/переустановке. Код синхронизации (создаётся автоматически) невосстановим при утере — ответственность за его сохранность на вас.",
        "Вы отвечаете за проверку точности данных и резервное копирование.",
        "Пароль счёта (необязательный) — это блокировка внутри приложения: вы отвечаете за хранение кода восстановления, который показывается только один раз. Мы не можем восстановить или сбросить пароль или код: если вы потеряете оба, данные этого счёта останутся недоступными из приложения.",
      ]},
      { h: "5. Бесплатность и предоставление «как есть»", p: ["Finbar бесплатна, предоставляется «как есть», без гарантий точности, в пределах закона."] },
      { h: "6. Лицензия", p: ["Личная, ограниченная, отзывная лицензия. Без прав собственности. Копирование и реверс-инжиниринг запрещены, кроме случаев, разрешённых законом."] },
      { h: "7. Разрешённое использование", p: ["Запрещены: незаконная деятельность, несанкционированный доступ, вмешательство в безопасность, вредоносное ПО, обход ограничений."] },
      { h: "8. Несовершеннолетние", p: ["Доступно несовершеннолетним без проверки возраста — рекомендуем надзор родителя/опекуна, принимающего Условия от их имени."] },
      { h: "9. Услуги третьих сторон", p: ["Supabase, Vercel, публичные сервисы курсов валют (open.er-api.com, api.frankfurter.app) и голосовые движки браузера — вне нашего прямого контроля.", "Для push-уведомлений, если вы их включите, Finbar также использует сервисы уведомлений браузеров и операционных систем (Google, Apple, Mozilla, Microsoft)."] },
      { h: "10. Ограничение ответственности", p: [
        "В пределах закона Оператор не отвечает за потерю данных, ошибки расчётов, сбои сервиса или финансовые решения на основе данных приложения.",
        "Ограничение не применяется там, где ответственность не может быть исключена законом. Права потребителя сохраняются.",
      ]},
      { h: "11. Изменения сервиса", p: ["Возможны изменения/приостановка с разумным уведомлением."] },
      { h: "12. Изменения условий", p: ["Возможны обновления с уведомлением о существенных изменениях."] },
      { h: "13. Применимое право и подсудность", p: ["Итальянское право. Для потребителей действует подсудность по Кодексу защиты прав потребителей Италии. Иные споры — по Гражданскому процессуальному кодексу Италии."] },
      { h: "14. Заключительные положения", p: ["Недействительность одного положения не влияет на остальные."] },
      { h: "15. Контакты", p: ["ns.spirituniversal@gmail.com. Оператор: Navzar Sobrab, Италия."] },
    ],
  },

  zh: {
    note: "本中文版本为便利用户提供的礼节性翻译。意大利文版本为正式参考版本；如有不一致之处，以意大利文版本为准。",
    privacyTitle: "隐私政策 — Finbar",
    updated: "最后更新：2026年12月8日",
    privacy: [
      { h: "1. 数据控制者及联系方式", p: [
        "数据控制者为 Navzar Sobrab，位于意大利。",
        "如有疑问或希望行使第9节权利，请联系：ns.spirituniversal@gmail.com。",
      ]},
      { h: "2. Finbar 如何运作", p: [
        "Finbar 是个人理财应用，可通过聊天、语音或扫描小票使用，无需账户；你也可以选择用密码保护单个账户（见 3.7）。",
        "数据保存在你的设备上，同时也保存在云数据库（Supabase）中，并与 Finbar 在你首次打开应用时自动生成的同步代码关联。该代码用于在其他设备上找回数据；无需注册账户。",
        "推送通知（手机上的每日总结，以及可选的到期事项和预算提醒）是可选功能，默认关闭，需要开启同步。",
        "Finbar 不是信贷机构，不提供财务、税务或会计建议。",
      ]},
      { h: "3. 处理的数据类别", p: [
        "3.1 输入的数据——金额、日期、分类、备注；到期事项和预算；账户名称及余额；语言、货币等偏好设置。请勿输入不必要的特殊类别数据。",
        "3.2 同步代码——首次打开应用时自动生成的技术标识符，按原样保存，未额外加密。请像密码一样对待：无恢复机制，每个代码最多 500 KB。",
        "3.3 麦克风——由浏览器/系统的语音引擎处理，可能发送至相应提供商服务器。我们不存储录音。",
        "3.4 相机与小票扫描——完全在设备本地处理（Tesseract.js），图像不会被发送或保存。",
        "3.5 技术数据——Vercel 和 Supabase 可能收集标准技术数据。不使用第三方分析或跟踪工具。",
        "3.6 推送通知（可选）——如果你开启，我们会在 Supabase 上保存你设备的通知地址及相关技术密钥（由浏览器提供）、应用语言、所选时间、时区、你的偏好（例如隐藏金额，或是否接收到期事项和预算提醒）、关联的同步码以及上次发送的日期。为生成通知，我们的服务器会读取你已同步的钱包数据（当前账户、前一天的交易、余额，以及在你开启相关提醒时的今天和明天的到期事项、预算与本周期的支出）。消息通过你的浏览器/系统的通知服务（Google、Apple、Mozilla 或 Microsoft）加密传输；如果你没有开启隐藏金额选项，通知可能会在锁屏上显示金额。通知会显示所选账户的数据，即使该账户已设置密码：如需避免，请使用隐藏金额选项。",
        "3.7 账户密码（可选）——如果你用密码保护某个账户，我们只会在该账户的数据中保存密码和恢复码的加密指纹（带随机盐的哈希），绝不保存明文密码或恢复码。我们无法得知或找回它们。该指纹会与账户的其他数据一起同步。",
      ]},
      { h: "4. 处理目的及法律依据", p: [
        "应用功能与同步——履行用户请求的服务（GDPR第6.1.b条）。安全——合法利益（第6.1.f条）。",
        "我们不将数据用于广告，不出售给第三方，不进行画像分析。",
        "推送通知（每日总结、到期事项和预算）——法律依据：同意（GDPR 第 6 条第 1 款 a 项）。你可以随时撤回：在“设置 → 通知”中关闭开关，或在浏览器中阻止通知；撤回不影响此前已进行的处理的合法性。",
      ]},
      { h: "5. 数据存储位置及共享", p: [
        "本地：保存在浏览器内存中。Supabase：托管于 eu-central-1（法兰克福）——欧洲经济区内。Vercel：美国公司，传输受其标准合同条款保护。",
        "汇率服务（open.er-api.com 和 api.frankfurter.app）：更改账户币种时，你的浏览器会直接向这些服务请求汇率，仅发送币种代码。与任何网站一样，它们可以看到标准技术数据（如 IP 地址）；不会收到金额、备注或钱包中的其他数据。",
        "浏览器和操作系统的推送服务（Google、Apple、Mozilla、Microsoft）：加密消息经由其服务器送达你的设备；它们可以看到通知地址和技术数据，但看不到内容。其中一些位于美国：向欧洲经济区以外的传输受各提供商相应保障措施的保护。发送由运行在 eu-central-1 区域（法兰克福）的 Supabase 函数执行。",
        "不会出于营销目的与第三方共享数据。",
      ]},
      { h: "6. Cookie", p: ["仅使用本地存储，不使用分析性 cookie。", "Finbar 还使用 service worker，这是浏览器的一项技术功能，用于离线使用，并在你开启时用于接收推送通知。它不是跟踪工具。"] },
      { h: "7. 数据保存期限", p: ["本地数据保存至删除；同步数据保存至主动删除或写信至 ns.spirituniversal@gmail.com 要求删除。", "推送通知订阅是例外：当你关闭通知，或通知服务报告其不再有效时会被删除；如果应用超过 180 天未续订，也会被自动删除。"] },
      { h: "8. 安全", p: ["HTTPS/TLS 加密及每代码 500 KB 限制。同步代码是访问你在服务器上数据的钥匙，请像密码一样保管。账户密码是应用内的锁定，可防止他人使用你的设备查看；它不会加密数据。", "服务器上的数据访问：数据库的访问仅限于运营者和技术服务提供方（Supabase），并受凭证保护。运营者不会查看你数据的内容，也不会将其用于任何目的，但为应你的要求解决与你有关的技术问题或履行法律义务而严格必需的情况除外。不过，任何知道你的同步代码的人都可以读取和修改该钱包的数据。"] },
      { h: "9. 你的权利", p: ["依据GDPR：访问、更正、删除、异议、可携带性。联系：ns.spirituniversal@gmail.com。可向意大利数据保护局或所在国机构投诉。", "通知订阅与你的姓名无关联：要行使对其的权利，只需在应用中关闭通知，相关数据即被删除；如有其他请求，请告知我们你的同步码。"] },
      { h: "10. 未成年人", p: ["Finbar 可供未成年人使用，无年龄验证机制——建议在家长/监护人监督下使用，由其承担责任。"] },
      { h: "11. 政策变更", p: ["重大变更将在应用内提示。"] },
      { h: "12. 联系方式", p: ["ns.spirituniversal@gmail.com。"] },
    ],
    termsTitle: "使用条款 — Finbar",
    terms: [
      { h: "1. 目的及接受", p: [
        "本条款规范 Finbar 的使用，由 Navzar Sobrab（「控制者」、「我们」）开发运营，位于意大利。",
        "使用 Finbar 即表示接受本条款。隐私政策为其组成部分。疑问：ns.spirituniversal@gmail.com。",
      ]},
      { h: "2. 服务说明", p: ["Finbar 是个人财务组织工具（收入、支出、分类、到期事项、预算、账户、余额），不是信贷机构或财务顾问，不能替代专业人士意见。"] },
      { h: "3. 访问及技术要求", p: ["你负责设备/浏览器/网络。语音识别和小票读取可能不完整。", "推送通知（可选）：属于信息性服务，我们不保证其送达、及时性或内容，这取决于设备、浏览器、操作系统、省电设置和网络连接。在 iPhone 上，需要将应用添加到主屏幕。通知可能在锁屏上显示金额：谁能看到你的设备由你负责，你也可以在设置中隐藏金额。你可以随时关闭。到期事项和预算提醒仅为提示：请勿将其作为按时付款和遵守期限的唯一依据。"] },
      { h: "4. 本地使用与同步代码", p: [
        "本地数据在删除/卸载后可能无法恢复。同步代码（自动生成）丢失后无法找回——因丢失或共享代码导致的未授权访问由你自行负责。",
        "你负责核实数据准确性并自行备份。",
        "账户密码（可选）是应用内的锁定：恢复码仅显示一次，请你自行妥善保管。我们无法找回或重置密码或恢复码：如果两者都丢失，该账户的数据将无法再通过应用访问。",
      ]},
      { h: "5. 免费及「按现状」提供", p: ["Finbar 目前免费，按现状提供，在法律允许范围内不保证准确性或连续性。"] },
      { h: "6. 使用许可", p: ["个人、有限、可撤销许可，不涉及所有权转让。禁止复制、逆向工程，法律允许的情形除外。"] },
      { h: "7. 允许的使用与禁止行为", p: ["禁止：非法活动、未经授权访问、干扰安全、恶意软件、规避安全措施。"] },
      { h: "8. 未成年人", p: ["可供未成年人使用，无年龄验证——建议在家长/监护人监督下使用，由其代为接受条款并负责。"] },
      { h: "9. 第三方服务", p: ["Supabase、Vercel、公共汇率服务（open.er-api.com、api.frankfurter.app）及浏览器语音引擎——不受我们直接控制。", "对于推送通知，如果你开启，Finbar 还会依赖浏览器和操作系统的通知服务（Google、Apple、Mozilla、Microsoft）。"] },
      { h: "10. 责任限制", p: [
        "在法律允许范围内，控制者不对数据丢失、计算错误、服务中断或基于应用数据的财务决策负责。",
        "该限制不适用于法律不允许排除责任的情形。消费者权利予以保留。",
      ]},
      { h: "11. 服务变更", p: ["可能在必要时修改/暂停应用，并尽量提前通知。"] },
      { h: "12. 条款变更", p: ["可能更新条款，重大变更将在应用内通知。"] },
      { h: "13. 适用法律及管辖", p: ["适用意大利法律。消费者管辖法院依意大利消费者法典确定。其他争议依意大利民事诉讼法确定。"] },
      { h: "14. 最终条款", p: ["某条款无效不影响其余条款效力。"] },
      { h: "15. 联系方式", p: ["ns.spirituniversal@gmail.com。控制者：Navzar Sobrab，意大利。"] },
    ],
  },
};
