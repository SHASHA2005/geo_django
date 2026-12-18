from mon_application.models import Commune 
from django.contrib.gis.utils import LayerMapping
from pathlib import Path

layer_Mapping={
    "nom":"NOM_COMM",
    "polygon":"POLYGON",
    
}

limites_communes_thies_shp=Path(__file__).parent/'data'/'Com_dept_Thies'/'Limites_communes_thies.shp'

def run():
    print('chargement des communes...')
    LayerMapping(Commune , limites_communes_thies_shp,layer_Mapping,transform =True).save(strick=False,)


   













   