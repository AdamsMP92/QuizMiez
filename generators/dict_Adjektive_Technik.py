import pandas as pd

words = {
    'digital': 'digital',
    'analog': 'analog',
    'automatic': 'automatisch',
    'manual': 'manuell',
    'wireless': 'kabellos',
    'connected': 'verbunden',
    'secure': 'sicher',
    'insecure': 'unsicher',
    'fast': 'schnell',
    'slow': 'langsam',
    'new': 'neu',
    'old': 'alt',
    'broken': 'kaputt',
    'compatible': 'kompatibel',
    'available': 'verfügbar',
    'online': 'online',
    'offline': 'offline',
    'technical': 'technisch',
    'useful': 'nützlich',
    'complicated': 'kompliziert',

    # Werkzeug
    'blunt': 'stumpf',
    'serrated': 'gezahnt',
    'pointed': 'spitz',
    'adjustable': 'verstellbar',
    'non-slip': 'rutschfest',
    'ergonomic': 'ergonomisch',
    'foldable': 'klappbar',
    'hardened': 'gehärtet',

    # Kfz
    'roadworthy': 'verkehrssicher',
    'fuel-efficient': 'kraftstoffsparend',
    'diesel-powered': 'dieselbetrieben',
    'air-cooled': 'luftgekühlt',
    'tubeless': 'schlauchlos',
    'rusty': 'rostig',
    'dented': 'verbeult',
    'overheated': 'überhitzt',

    # Baustelle
    'load-bearing': 'tragend',
    'reinforced': 'verstärkt',
    'waterproof': 'wasserdicht',
    'weatherproof': 'wetterfest',
    'fire-resistant': 'feuerbeständig',
    'prefabricated': 'vorgefertigt',
    'horizontal': 'waagerecht',
    'vertical': 'senkrecht',

    # Elektrik
    'conductive': 'leitfähig',
    'insulated': 'isoliert',
    'grounded': 'geerdet',
    'rechargeable': 'wiederaufladbar',
    'battery-powered': 'batteriebetrieben',
    'single-phase': 'einphasig',
    'three-phase': 'dreiphasig',
    'dimmable': 'dimmbar',

    # Mechanik
    'mechanical': 'mechanisch',
    'hydraulic': 'hydraulisch',
    'pneumatic': 'pneumatisch',
    'rigid': 'starr',
    'elastic': 'elastisch',
    'lubricated': 'geschmiert',
    'wear-resistant': 'verschleißfest',
    'low-friction': 'reibungsarm',
}

df = pd.DataFrame.from_dict(
    words,
    orient="index",
    columns=["German"]
)

df.index.name = "English"

df.to_csv("../csv-files/dict_Adjektive_Technik.csv")
