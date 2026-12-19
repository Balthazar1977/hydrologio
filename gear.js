/* ===== Equipment & supplies catalog =====
   Greek is the base text. GEAR_EN holds English names/notes per item id and group key.
   prio: 1 essential, 2 recommended, 3 optional ; types: reef | fresh | both ; calc: key for monthly amount */
const GEAR_EL = [
  { k: 'lab', g: 'Εργαστήριο dosing', types: 'both', items: [
    ['scale01', 'Ζυγαριά ακριβείας 0,01 g', 1, 'Για τα γραμμάρια των διαλυμάτων. Ζυγαριά κοσμημάτων έως 100–200 g κάνει.'],
    ['scale1', 'Ζυγαριά κουζίνας 1 g (έως 2–5 kg)', 2, 'Για αλάτι και μεγάλες ποσότητες σκόνης.'],
    ['cyl', 'Ογκομετρικοί κύλινδροι 100 / 500 / 1000 ml', 1, 'Το διάλυμα συμπληρώνεται μέχρι τον τελικό όγκο, όχι «1 L νερό + σκόνη».'],
    ['syr', 'Σύριγγες 10 ml και 60 ml (σημειωμένες ανά διάλυμα)', 1, 'Μία σύριγγα ανά διάλυμα, για να μην αναμιχθούν Ca και Alk.'],
    ['funnel', 'Χωνί και ανάδευση (πλαστικό κουτάλι ή μαγνητικός αναδευτήρας)', 2, 'Ο μαγνητικός αναδευτήρας διαλύει γρήγορα το μαγνήσιο και το CaCl₂.'],
    ['bottles', 'Μπουκάλια HDPE ή σκούρα PET με καπάκι, ετικέτες, ανεξίτηλος μαρκαδόρος', 1, 'Γράφε όνομα, συγκέντρωση g/L και ημερομηνία.'],
    ['ppe', 'Γάντια νιτριλίου και γυαλιά', 1, 'Το CaCl₂ ζεσταίνεται, το Ca(OH)₂ και η Na₂CO₃ ερεθίζουν δέρμα και μάτια.'],
    ['rodi_store', 'Μπιτόνι RO/DI 10–25 L (food-grade) με καπάκι', 1, 'Για αναπλήρωση, διαλύματα και αλλαγές νερού.']
  ]},
  { k: 'r_water', g: 'Νερό & αλάτι', types: 'reef', items: [
    ['rodi', 'Μονάδα RO/DI 4 σταδίων', 1, 'Πάντα TDS 0 στο νερό του reef.'],
    ['tds', 'Μετρητής TDS', 1, 'Έλεγχος εξόδου RO/DI. Όταν δείχνει > 1 ppm, αλλάζεις ρητίνη.'],
    ['resin', 'Ανταλλακτική ρητίνη DI και προφίλτρα', 2, 'Η ρητίνη τελειώνει πρώτη. Κράτα μία εφεδρική.'],
    ['salt', 'Αλάτι reef', 1, 'Γράψε τις τιμές Alk/Ca/Mg της συσκευασίας στις Ρυθμίσεις.'],
    ['mixtub', 'Δοχείο ανάμειξης αλμυρού νερού + μικρή αντλία + θερμοστάτης', 1, 'Το νέο νερό ανακατεύεται 2–24 ώρες και φτάνει στη θερμοκρασία του ενυδρείου πριν μπει.'],
    ['buckets', '2 κουβάδες μόνο για το ενυδρείο (με σημάδια λίτρων)', 1, 'Ποτέ με απορρυπαντικά.']
  ]},
  { k: 'r_tests', g: 'Μετρήσεις', types: 'reef', items: [
    ['refr', 'Διαθλασίμετρο αλατότητας με ATC', 1, 'Το υδρόμετρο με βελόνα δεν είναι αρκετά ακριβές για κοράλλια.'],
    ['cal35', 'Υγρό βαθμονόμησης 35 ppt', 1, 'Το διαθλασίμετρο βαθμονομείται με αυτό, όχι μόνο με νερό RO.'],
    ['t_alk', 'Τεστ αλκαλικότητας ακριβείας (Salifert / Red Sea Pro / Hanna HI772)', 1, 'Το πιο σημαντικό τεστ: από αυτό βγαίνει όλο το dosing.'],
    ['t_ca', 'Τεστ ασβεστίου (Salifert / Red Sea)', 1, 'Μία φορά την εβδομάδα.'],
    ['t_mg', 'Τεστ μαγνησίου (Salifert / Red Sea)', 2, 'Κάθε 1–2 εβδομάδες.'],
    ['t_no3', 'Τεστ νιτρικών χαμηλής κλίμακας (Salifert / Red Sea)', 1, 'Στόχος 2–15 ppm. Το μηδέν δεν είναι καλό για κοράλλια.'],
    ['t_po4', 'Hanna Checker φωσφόρου ULR (HI736) ή φωσφορικών ULR (HI774)', 1, 'Τα χρωματικά κιτ δεν διαβάζουν σωστά το 0,02–0,1. Το HI736 δείχνει ppb φωσφόρου: × 3,066 ÷ 1000 = ppm PO₄ (η Καταγραφή το μετατρέπει μόνη της).'],
    ['t_nh3', 'Τεστ αμμωνίας και νιτρωδών', 1, 'Για τον κύκλο αζώτου και για μετά από θάνατο ζώου.'],
    ['thermo', 'Ψηφιακό θερμόμετρο', 1, 'Με δεύτερο αισθητήρα αν ο θερμοστάτης είναι κρυμμένος στο φίλτρο.'],
    ['t_ph', 'pH μετρητής ή monitor', 3, 'Χρήσιμο με kalkwasser.']
  ]},
  { k: 'r_dose', g: 'Υλικά dosing', types: 'reef', items: [
    ['cacl2', 'Χλωριούχο ασβέστιο CaCl₂·2H₂O (ή άνυδρο)', 1, 'Καθαρότητας τροφίμων ή αναλυτικό, όχι για αφύγρανση σπιτιού.', 'ca'],
    ['nahco3', 'Μαγειρική σόδα NaHCO₃', 1, 'Σούπερ μάρκετ ή φαρμακείο, χωρίς πρόσθετα. Ψημένη στους 180 °C γίνεται Na₂CO₃.', 'alk'],
    ['mgcl', 'Χλωριούχο μαγνήσιο MgCl₂·6H₂O', 2, 'Για Balling, ή όταν το Mg πέφτει κάτω από 1250.', 'mgcl'],
    ['mgso4', 'Θειικό μαγνήσιο MgSO₄·7H₂O (άλας Epsom)', 2, 'Μικρό ποσοστό μαζί με το χλωριούχο, για τα θειικά.', 'mgso4'],
    ['kalk', 'Υδροξείδιο ασβεστίου Ca(OH)₂ (kalkwasser)', 3, 'Μόνο αν διαλέξεις kalkwasser μέσω ATO. Κλειστό δοχείο, μακριά από τον αέρα.', 'kalk'],
    ['doser', 'Δοσομετρική αντλία 2–3 καναλιών', 2, 'Μικρές δόσεις όλη μέρα = σταθερή Alk. Απαραίτητη αν λείπεις για μέρες.'],
    ['dtube', 'Σωληνάκια dosing, βάση συγκράτησης άκρων, check valves', 2, 'Τα άκρα Ca και Alk σε διαφορετικά σημεία ροής, πάνω από την επιφάνεια.']
  ]},
  { k: 'r_sys', g: 'Φίλτρο, ροή, φως', types: 'reef', items: [
    ['wave', 'Κυκλοφορητής', 1, 'Ροή 20–40× τον όγκο την ώρα για μαλακά και LPS.'],
    ['heater', 'Θερμοστάτης', 1, 'Σωστή ισχύς ~1 W/L.'],
    ['light', 'Φωτισμός reef', 1, 'Ξεκίνα χαμηλά και ανέβαινε σταδιακά μέσα σε εβδομάδες.'],
    ['ato', 'Αυτόματη αναπλήρωση (ATO) με όριο ασφαλείας', 1, 'Η εξάτμιση αλλάζει την αλατότητα. Σε μικρά ενυδρεία είναι απαραίτητο.'],
    ['media', 'Σφουγγάρι, κεραμικά, εφεδρικό σφουγγάρι', 1, 'Το σφουγγάρι πλένεται σε νερό ενυδρείου, όχι βρύσης.'],
    ['carbon', 'Ενεργός άνθρακας και σακουλάκι', 2, 'Για καθαρό νερό και τοξίνες από μαλακά κοράλλια. Αλλαγή κάθε μήνα.'],
    ['gfo', 'GFO ή απορροφητής φωσφορικών', 3, 'Μόνο αν τα PO₄ μένουν > 0,15.'],
    ['skimmer', 'Πρωτεϊνοσυλλέκτης (skimmer)', 2, 'Χωρίς skimmer, οι εβδομαδιαίες αλλαγές νερού ~10% είναι υποχρεωτικές.']
  ]},
  { k: 'r_maint', g: 'Συντήρηση', types: 'reef', items: [
    ['magnet', 'Μαγνήτης καθαρισμού για το πάχος του γυαλιού', 1, 'Πρόσεχε την άμμο ανάμεσα — χαράζει.'],
    ['scraper', 'Ξύστρα με λεπίδα (για coralline)', 2, 'Πλαστική λεπίδα κοντά στη σιλικόνη.'],
    ['siphon', 'Σιφώνιο/σωλήνας αλλαγής νερού', 1, 'Για καθαρισμό άμμου και αλλαγή νερού μαζί.'],
    ['tongs', 'Μακριά λαβίδα', 2, 'Μετακίνηση frags χωρίς χέρια στο νερό.'],
    ['gloves_l', 'Μακριά γάντια', 2, 'Κάποια μαλακά κοράλλια είναι τοξικά (palythoa).'],
    ['towels', 'Πετσέτες μικροϊνών', 3, 'Για αλάτι σε γυαλί και φωτιστικό.']
  ]},
  { k: 'r_live', g: 'Κοράλλια & ζώα', types: 'reef', items: [
    ['dip', 'Dip κοραλλιών (π.χ. CoralRx, Bayer/Revive)', 1, 'Κάθε νέο κοράλλι μπαίνει σε dip για παράσιτα.'],
    ['glue', 'Κόλλα κυανοακρυλικού σε gel + εποξική πάστα', 1, 'Για στήσιμο frags και βράχων.'],
    ['plugs', 'Frag plugs και βάση frags', 3, ''],
    ['accl', 'Δοχείο εγκλιματισμού και σωληνάκι drip', 1, 'Για ψάρια και ασπόνδυλα.'],
    ['qt', 'Ενυδρείο καραντίνας 30–40 L', 2, 'Για νέα ψάρια. Μια ασθένεια σε μικρό ενυδρείο δύσκολα αντιμετωπίζεται.'],
    ['food', 'Κατεψυγμένα (mysis, artemia), pellets, τροφή κοραλλιών', 1, 'Λίγο και συχνά. Κράτα το PO₄ χαμηλά.'],
    ['nh4cl', 'Πηγή αμμωνίας για κύκλο χωρίς ψάρια (NH₄Cl)', 2, 'Με τα βακτήρια: δόση για ~2 ppm, κάθε φορά που πέφτει στο 0.']
  ]},
  { k: 'f_water', g: 'Νερό & αλλαγές', types: 'fresh', items: [
    ['dechl', 'Αποχλωριωτής', 1, 'Σε κάθε αλλαγή νερού βρύσης, για ολόκληρο τον όγκο του νέου νερού.'],
    ['f_siphon', 'Σωλήνας αλλαγής νερού με καμπάνα (ή σύστημα βρύσης)', 1, 'Για μεγάλες εβδομαδιαίες αλλαγές σε ενυδρείο 100+ L αξίζει σύστημα βρύσης.'],
    ['f_buckets', 'Κουβάδες μόνο για το ενυδρείο', 1, ''],
    ['f_thermo', 'Ψηφιακό θερμόμετρο', 1, 'Το νέο νερό ±1 °C από το ενυδρείο.'],
    ['f_heater', 'Θερμοστάτης', 1, ''],
    ['f_tds', 'Μετρητής TDS', 3, 'Δείχνει πότε συσσωρεύονται άλατα ανάμεσα στις αλλαγές.']
  ]},
  { k: 'f_tests', g: 'Μετρήσεις', types: 'fresh', items: [
    ['f_kit', 'Κιτ NO₃, KH, GH, pH (API/JBL/Sera)', 1, 'Το NO₃ λίγο πριν την αλλαγή νερού δείχνει πόσο λίπασμα χρειάζεται.'],
    ['f_nh3', 'Τεστ αμμωνίας και νιτρωδών', 1, 'Μετά από καθάρισμα φίλτρου ή θάνατο ψαριού.'],
    ['f_po4', 'Τεστ φωσφορικών', 2, 'Για ρύθμιση της λίπανσης EI/Lean.'],
    ['f_fe', 'Τεστ σιδήρου', 3, ''],
    ['f_k', 'Τεστ καλίου', 3, 'Χρήσιμο μόνο αν έχεις συμπτώματα έλλειψης (τρύπες σε φύλλα).']
  ]},
  { k: 'f_co2', g: 'CO₂', types: 'fresh', items: [
    ['co2cyl', 'Φιάλη CO₂ (και εφεδρική ή κανονισμένη αναπλήρωση)', 1, 'Η φιάλη που αδειάζει ή αλλάζει απότομα δίνει άλγη. Σημείωσε την αλλαγή στην Καταγραφή.'],
    ['co2reg', 'Μειωτήρας με βελόνα ρύθμισης και solenoid', 1, 'Η βελόνα κρατά σταθερή ροή όσο αδειάζει η φιάλη.'],
    ['co2timer', 'Χρονοδιακόπτης solenoid', 1, 'Το CO₂ ανοίγει ~1 ώρα πριν τα φώτα και κλείνει ~1 ώρα πριν σβήσουν.'],
    ['dropck', 'Drop checker με διάλυμα αναφοράς 4 dKH', 1, 'Το νερό του ενυδρείου μέσα δεν δίνει σωστή ένδειξη. Χρειάζεται το διάλυμα 4 dKH.'],
    ['bubble', 'Μετρητής φυσαλίδων και check valve για CO₂', 1, 'Το check valve προστατεύει τον μειωτήρα από νερό.'],
    ['co2tube', 'Σωλήνας ανθεκτικός στο CO₂', 2, 'Ο απλός σιλικόνης αφήνει CO₂ να διαφεύγει.'],
    ['diff', 'Διαχυτής ή reactor', 1, 'Σε ενυδρεία πάνω από ~150 L ένας reactor στην έξοδο του φίλτρου διαλύει καλύτερα.'],
    ['leak', 'Σαπουνόνερο σε μπουκάλι για έλεγχο διαρροών', 2, 'Σε κάθε αλλαγή φιάλης.']
  ]},
  { k: 'f_fert', g: 'Λίπανση', types: 'fresh', items: [
    ['kno3', 'Νιτρικό κάλιο KNO₃', 1, 'Γεωπονικά ή υδροπονία, λιπασματικής ή καθαρής ποιότητας.', 'KNO3'],
    ['kh2po4', 'Μονοφωσφορικό κάλιο KH₂PO₄ (MKP)', 1, '', 'KH2PO4'],
    ['k2so4', 'Θειικό κάλιο K₂SO₄', 1, '', 'K2SO4'],
    ['csm', 'Ιχνοστοιχεία CSM+B', 1, '', 'CSM'],
    ['f_mgso4', 'Θειικό μαγνήσιο MgSO₄·7H₂O', 3, 'Μόνο αν το GH < 4 ή φαίνεται έλλειψη Mg.'],
    ['ascorbic', 'Ασκορβικό ή κιτρικό οξύ', 2, 'Συντηρητικό για το μπουκάλι micro.'],
    ['f_bottles', '2 σκούρα μπουκάλια 500 ml με δοσομετρικό καπάκι ή αντλία', 1, 'Macro και micro ποτέ μαζί.'],
    ['roottabs', 'Root tabs για φυτά ρίζας', 3, 'Αν έχεις φυτά που τρέφονται από το υπόστρωμα.']
  ]},
  { k: 'f_plants', g: 'Φυτά & άλγη', types: 'fresh', items: [
    ['scissors', 'Ψαλίδι aquascaping (ίσιο ή κυρτό)', 1, ''],
    ['tweezers', 'Λαβίδα 25–30 cm', 1, ''],
    ['h2o2', 'Υπεροξείδιο υδρογόνου 3%', 2, 'Για τοπική θεραπεία black beard algae: σύριγγα με τη ροή κλειστή, ~1,5 ml ανά 10 L το μέγιστο.'],
    ['glut', 'Υγρός άνθρακας (γλουταραλδεΰδη)', 3, 'Βοηθά με BBA. Πρόσεχε τη δόση με γαρίδες, σαλιγκάρια και ευαίσθητα φυτά.'],
    ['ltimer', 'Χρονοδιακόπτης φωτισμού', 1, '6–8 ώρες φως. Περισσότερο δεν βοηθά, φέρνει άλγη.']
  ]},
  { k: 'f_filter', g: 'Φίλτρο & συντήρηση', types: 'fresh', items: [
    ['f_magnet', 'Μαγνήτης ή ξύστρα τζαμιών', 1, ''],
    ['brush', 'Βούρτσα για σωλήνες φίλτρου', 2, 'Οι σωλήνες βουλώνουν και μειώνουν τη ροή.'],
    ['f_media', 'Εφεδρικά σφουγγάρια ή κεραμικά', 2, 'Ποτέ όλο το υλικό μαζί σε καθάρισμα.'],
    ['net', 'Απόχη', 1, '']
  ]},
  { k: 'f_fish', g: 'Ψάρια & υγεία', types: 'fresh', items: [
    ['f_food', 'Βασική τροφή, wafers για ψάρια βυθού, spirulina, λαχανικά', 1, 'Pleco και σαλιγκάρια θέλουν και φυτικές τροφές.'],
    ['f_qt', 'Ενυδρείο καραντίνας ή νοσοκομείο', 2, 'Για νέα ψάρια και για ψάρια που δέχονται επιθέσεις.'],
    ['meds', 'Βασικά φάρμακα (λευκή στίγμα, βακτηριακά)', 2, 'Πολλά είναι τοξικά για ασπόνδυλα — βγάλε πρώτα σαλιγκάρια και γαρίδες.'],
    ['f_feeder', 'Αυτόματη ταΐστρα', 2, 'Για απουσίες.']
  ]},
  { k: 'safety', g: 'Ασφάλεια & απουσίες', types: 'both', items: [
    ['rcd', 'Ρελέ διαφυγής (RCD) στο κύκλωμα', 1, 'Νερό και ρεύμα. Δεν είναι προαιρετικό.'],
    ['drip', 'Drip loops σε όλα τα καλώδια, πολύπριζο ψηλά', 1, ''],
    ['spareheat', 'Εφεδρικός θερμοστάτης', 2, 'Ο θερμοστάτης που κολλάει «ανοιχτός» μπορεί να βράσει ένα μικρό ενυδρείο.'],
    ['airbatt', 'Αντλία αέρα μπαταρίας ή UPS για διακοπή ρεύματος', 2, 'Οξυγόνο όταν σταματούν οι αντλίες.'],
    ['wifi_t', 'Θερμόμετρο/πρίζες WiFi με ειδοποίηση', 2, 'Για μεγάλες απουσίες: βλέπεις θερμοκρασία και κλείνεις συσκευές από μακριά.'],
    ['sparesalt', 'Αποθέματα (αλάτι, λιπάσματα, τροφές) για 2 μήνες', 2, 'Πριν από διακοπές.']
  ]}
];

const GEAR_EN = {
  groups: {
    lab: 'Dosing lab', r_water: 'Water & salt', r_tests: 'Testing', r_dose: 'Dosing supplies', r_sys: 'Filtration, flow, light',
    r_maint: 'Maintenance', r_live: 'Corals & livestock', f_water: 'Water & changes', f_tests: 'Testing', f_co2: 'CO₂',
    f_fert: 'Fertilizers', f_plants: 'Plants & algae', f_filter: 'Filter & maintenance', f_fish: 'Fish & health', safety: 'Safety & time away'
  },
  items: {
    scale01: ['Precision scale 0.01 g', 'For weighing salts for solutions. A 100–200 g jewellery scale is fine.'],
    scale1: ['Kitchen scale 1 g (up to 2–5 kg)', 'For salt mix and large amounts of powder.'],
    cyl: ['Graduated cylinders 100 / 500 / 1000 ml', 'Top the solution up to the final volume — not “1 L of water + powder”.'],
    syr: ['Syringes 10 ml and 60 ml (labelled per solution)', 'One syringe per solution, so Ca and Alk never mix.'],
    funnel: ['Funnel and stirring (plastic spoon or magnetic stirrer)', 'A magnetic stirrer dissolves magnesium and CaCl₂ quickly.'],
    bottles: ['HDPE or dark PET bottles with caps, labels, permanent marker', 'Write the name, concentration in g/L and the date.'],
    ppe: ['Nitrile gloves and safety glasses', 'CaCl₂ heats up; Ca(OH)₂ and Na₂CO₃ irritate skin and eyes.'],
    rodi_store: ['RO/DI container 10–25 L (food-grade) with lid', 'For top-off, solutions and water changes.'],
    rodi: ['4-stage RO/DI unit', 'Always TDS 0 for reef water.'],
    tds: ['TDS meter', 'Checks RO/DI output. Above 1 ppm, replace the resin.'],
    resin: ['Spare DI resin and pre-filters', 'Resin runs out first. Keep a spare.'],
    salt: ['Reef salt', 'Enter the Alk/Ca/Mg values from the bag in Settings.'],
    mixtub: ['Saltwater mixing container + small pump + heater', 'New water mixes for 2–24 hours and reaches tank temperature before it goes in.'],
    buckets: ['2 buckets used only for the aquarium (with litre marks)', 'Never with detergents.'],
    refr: ['Salinity refractometer with ATC', 'A swing-arm hydrometer is not accurate enough for corals.'],
    cal35: ['35 ppt calibration fluid', 'Calibrate the refractometer with this, not just with RO water.'],
    t_alk: ['Precision alkalinity test (Salifert / Red Sea Pro / Hanna HI772)', 'The most important test: all dosing is based on it.'],
    t_ca: ['Calcium test (Salifert / Red Sea)', 'Once a week.'],
    t_mg: ['Magnesium test (Salifert / Red Sea)', 'Every 1–2 weeks.'],
    t_no3: ['Low-range nitrate test (Salifert / Red Sea)', 'Target 2–15 ppm. Zero is not good for corals.'],
    t_po4: ['Hanna phosphorus ULR Checker (HI736) or phosphate ULR (HI774)', 'Colour-chart kits can’t read 0.02–0.1 reliably. HI736 shows ppb phosphorus: × 3.066 ÷ 1000 = ppm PO₄ (the Log converts it for you).'],
    t_nh3: ['Ammonia and nitrite tests', 'For the nitrogen cycle and after a livestock death.'],
    thermo: ['Digital thermometer', 'With a second probe if the heater is hidden in the filter.'],
    t_ph: ['pH meter or monitor', 'Useful with kalkwasser.'],
    cacl2: ['Calcium chloride CaCl₂·2H₂O (or anhydrous)', 'Food or analytical grade — not the moisture-absorber kind for homes.'],
    nahco3: ['Baking soda NaHCO₃', 'Supermarket or pharmacy, no additives. Baked at 180 °C it becomes Na₂CO₃.'],
    mgcl: ['Magnesium chloride MgCl₂·6H₂O', 'For Balling, or when Mg drops below 1250.'],
    mgso4: ['Magnesium sulfate MgSO₄·7H₂O (Epsom salt)', 'A small share alongside the chloride, for sulfate.'],
    kalk: ['Calcium hydroxide Ca(OH)₂ (kalkwasser)', 'Only if you choose kalkwasser via ATO. Keep sealed, away from air.'],
    doser: ['2–3 channel dosing pump', 'Small doses all day = stable Alk. Essential if you’re away for days.'],
    dtube: ['Dosing tubing, line holder, check valves', 'Ca and Alk lines in different flow spots, above the surface.'],
    wave: ['Wavemaker / powerhead', 'Flow of 20–40× tank volume per hour for softies and LPS.'],
    heater: ['Heater', 'Right size is ~1 W/L.'],
    light: ['Reef lighting', 'Start low and ramp up gradually over weeks.'],
    ato: ['Auto top-off (ATO) with a safety limit', 'Evaporation changes salinity. Essential on small tanks.'],
    media: ['Sponge, ceramic media, spare sponge', 'Rinse the sponge in tank water, not tap water.'],
    carbon: ['Activated carbon and media bag', 'For clear water and soft-coral toxins. Replace monthly.'],
    gfo: ['GFO or phosphate remover', 'Only if PO₄ stays > 0.15.'],
    skimmer: ['Protein skimmer', 'Without a skimmer, weekly ~10% water changes are a must.'],
    magnet: ['Cleaning magnet rated for the glass thickness', 'Watch for sand between the pads — it scratches.'],
    scraper: ['Blade scraper (for coralline)', 'Use a plastic blade near the silicone.'],
    siphon: ['Siphon / water-change hose', 'Clean the sand and change water in one go.'],
    tongs: ['Long tongs', 'Move frags without putting your hands in.'],
    gloves_l: ['Long gloves', 'Some soft corals are toxic (palythoa).'],
    towels: ['Microfibre towels', 'For salt creep on glass and lights.'],
    dip: ['Coral dip (e.g. CoralRx, Bayer/Revive)', 'Dip every new coral for pests.'],
    glue: ['Gel cyanoacrylate glue + epoxy putty', 'For mounting frags and rock.'],
    plugs: ['Frag plugs and frag rack', ''],
    accl: ['Acclimation container and drip line', 'For fish and invertebrates.'],
    qt: ['Quarantine tank 30–40 L', 'For new fish. Disease in a small tank is hard to treat.'],
    food: ['Frozen (mysis, artemia), pellets, coral food', 'Little and often. Keep PO₄ low.'],
    nh4cl: ['Ammonia source for a fishless cycle (NH₄Cl)', 'With bacteria: dose to ~2 ppm each time it falls to 0.'],
    dechl: ['Dechlorinator', 'At every tap-water change, for the full volume of new water.'],
    f_siphon: ['Gravel vacuum (or tap-connected system)', 'For big weekly changes on 100+ L tanks a tap system is worth it.'],
    f_buckets: ['Buckets used only for the aquarium', ''],
    f_thermo: ['Digital thermometer', 'New water within ±1 °C of the tank.'],
    f_heater: ['Heater', ''],
    f_tds: ['TDS meter', 'Shows when minerals build up between changes.'],
    f_kit: ['NO₃, KH, GH, pH kit (API/JBL/Sera)', 'NO₃ just before the water change shows how much fertilizer is needed.'],
    f_nh3: ['Ammonia and nitrite tests', 'After cleaning the filter or a fish death.'],
    f_po4: ['Phosphate test', 'For tuning EI/Lean fertilizing.'],
    f_fe: ['Iron test', ''],
    f_k: ['Potassium test', 'Only useful if you see deficiency signs (holes in leaves).'],
    co2cyl: ['CO₂ cylinder (plus a spare or a refill plan)', 'A cylinder running out or changing suddenly causes algae. Note the change in the Log.'],
    co2reg: ['Regulator with needle valve and solenoid', 'The needle valve keeps the flow steady as the cylinder empties.'],
    co2timer: ['Solenoid timer', 'CO₂ on ~1 hour before lights, off ~1 hour before lights out.'],
    dropck: ['Drop checker with 4 dKH reference solution', 'Tank water inside gives a wrong reading. It needs the 4 dKH solution.'],
    bubble: ['Bubble counter and CO₂ check valve', 'The check valve protects the regulator from water.'],
    co2tube: ['CO₂-resistant tubing', 'Plain silicone tubing leaks CO₂.'],
    diff: ['Diffuser or reactor', 'On tanks above ~150 L a reactor on the filter outlet dissolves better.'],
    leak: ['Soapy water spray for leak checks', 'At every cylinder change.'],
    kno3: ['Potassium nitrate KNO₃', 'Garden or hydroponics supplier, fertilizer or pure grade.'],
    kh2po4: ['Monopotassium phosphate KH₂PO₄ (MKP)', ''],
    k2so4: ['Potassium sulfate K₂SO₄', ''],
    csm: ['CSM+B trace mix', ''],
    f_mgso4: ['Magnesium sulfate MgSO₄·7H₂O', 'Only if GH < 4 or you see Mg deficiency.'],
    ascorbic: ['Ascorbic or citric acid', 'Preservative for the micro bottle.'],
    f_bottles: ['2 dark 500 ml bottles with dosing cap or pump', 'Never mix macro and micro.'],
    roottabs: ['Root tabs', 'If you have plants that feed from the substrate.'],
    scissors: ['Aquascaping scissors (straight or curved)', ''],
    tweezers: ['Tweezers 25–30 cm', ''],
    h2o2: ['Hydrogen peroxide 3%', 'Spot treatment for black beard algae: syringe with flow off, max ~1.5 ml per 10 L.'],
    glut: ['Liquid carbon (glutaraldehyde)', 'Helps with BBA. Careful with the dose around shrimp, snails and sensitive plants.'],
    ltimer: ['Light timer', '6–8 hours of light. More doesn’t help — it brings algae.'],
    f_magnet: ['Glass magnet or scraper', ''],
    brush: ['Filter hose brush', 'Hoses clog and reduce flow.'],
    f_media: ['Spare sponges or ceramic media', 'Never clean all the media at once.'],
    net: ['Fish net', ''],
    f_food: ['Staple food, bottom-feeder wafers, spirulina, vegetables', 'Plecos and snails also need plant-based food.'],
    f_qt: ['Quarantine or hospital tank', 'For new fish and for fish being attacked.'],
    meds: ['Basic medications (ich, bacterial)', 'Many are toxic to invertebrates — remove snails and shrimp first.'],
    f_feeder: ['Automatic feeder', 'For time away.'],
    rcd: ['Residual-current device (RCD/GFCI) on the circuit', 'Water and electricity. Not optional.'],
    drip: ['Drip loops on every cable, power strip mounted high', ''],
    spareheat: ['Spare heater', 'A heater stuck “on” can cook a small tank.'],
    airbatt: ['Battery air pump or UPS for power cuts', 'Oxygen when the pumps stop.'],
    wifi_t: ['WiFi thermometer / smart plugs with alerts', 'For long trips: see the temperature and switch devices remotely.'],
    sparesalt: ['2 months of supplies (salt, fertilizers, food)', 'Before holidays.']
  }
};

function buildGear(lang) {
  if (lang !== 'en') return GEAR_EL;
  return GEAR_EL.map(g => ({
    ...g, g: GEAR_EN.groups[g.k] || g.g,
    items: g.items.map(([id, n, pr, why, calc]) => { const e = GEAR_EN.items[id]; return [id, e ? e[0] : n, pr, e ? e[1] : why, calc]; })
  }));
}
