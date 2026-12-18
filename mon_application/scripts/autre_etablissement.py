from mon_application.models import Etablissement, Categorie
from django.contrib.gis.utils import LayerMapping
from pathlib import Path

layer_mapping = {
    "nom": "DESIGNATIO",
    "categorie": {"nom": "DESCRIPTIF"},
    "geom": "POINT",
    "commune": {"nom": "CCRCA"},
}

sante_shp = Path(__file__).parent / 'data' / 'Sante_thies' / 'sante_thies.shp'

def run():
    # 1) vider les anciens établissements
    Etablissement.objects.all().delete()

    # 2) créer les catégories (sans doublon grâce à get_or_create)
    categories = ['Hôpital privé', 'Hôpital public', 'Centre de santé',
                  'Centre médico social', 'Poste de santé']
    for category in categories:
        Categorie.objects.get_or_create(nom=category)

    # 3) charger UNE seule fois, hors de la boucle
    print('chargement des etablissements de santé...')
    lm = LayerMapping(Etablissement, sante_shp, layer_mapping, transform=True)
    lm.save(strict=False, verbose=True)