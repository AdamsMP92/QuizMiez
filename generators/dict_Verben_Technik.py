import pandas as pd

words = {
    'to install': 'installieren',
    'to update': 'aktualisieren',
    'to download': 'herunterladen',
    'to upload': 'hochladen',
    'to save': 'speichern',
    'to delete': 'löschen',
    'to copy': 'kopieren',
    'to paste': 'einfügen',
    'to print': 'drucken',
    'to scan': 'scannen',
    'to charge': 'aufladen',
    'to connect': 'verbinden',
    'to disconnect': 'trennen',
    'to start': 'starten',
    'to restart': 'neu starten',
    'to shut down': 'herunterfahren',
    'to log in': 'sich anmelden',
    'to log out': 'sich abmelden',
    'to search': 'suchen',
    'to repair': 'reparieren',

    # Werkzeug
    'to saw': 'sägen',
    'to sharpen': 'schärfen',
    'to chisel': 'meißeln',
    'to cut to size': 'zuschneiden',
    'to deburr': 'entgraten',
    'to sand wood': 'Holz schleifen',
    'to clamp a workpiece': 'ein Werkstück einspannen',
    'to drive in a nail': 'einen Nagel einschlagen',

    # Kfz
    'to refuel': 'tanken',
    'to steer': 'lenken',
    'to accelerate': 'beschleunigen',
    'to shift gears': 'schalten',
    'to tow a car': 'ein Auto abschleppen',
    'to change the oil': 'das Öl wechseln',
    'to inflate a tire': 'einen Reifen aufpumpen',
    'to jump-start a car': 'einem Auto Starthilfe geben',

    # Baustelle
    'to lay bricks': 'mauern',
    'to pave': 'pflastern',
    'to dig a trench': 'einen Graben ausheben',
    'to pour concrete': 'Beton gießen',
    'to erect scaffolding': 'ein Gerüst aufbauen',
    'to plaster a wall': 'eine Wand verputzen',
    'to lay tiles': 'Fliesen verlegen',
    'to demolish a building': 'ein Gebäude abreißen',

    # Elektrik
    'to solder': 'löten',
    'to wire': 'verdrahten',
    'to ground': 'erden',
    'to strip a wire': 'einen Draht abisolieren',
    'to insulate a cable': 'ein Kabel isolieren',
    'to replace a fuse': 'eine Sicherung austauschen',
    'to measure the voltage': 'die Spannung messen',
    'to close a circuit': 'einen Stromkreis schließen',

    # Mechanik
    'to weld': 'schweißen',
    'to mill': 'fräsen',
    'to rivet': 'nieten',
    'to bend metal': 'Metall biegen',
    'to tighten a screw': 'eine Schraube festziehen',
    'to loosen a nut': 'eine Mutter lösen',
    'to lubricate a bearing': 'ein Lager schmieren',
    'to compress a spring': 'eine Feder zusammendrücken',
}

df = pd.DataFrame.from_dict(
    words,
    orient="index",
    columns=["German"]
)

df.index.name = "English"

df.to_csv("../csv-files/dict_Verben_Technik.csv")
