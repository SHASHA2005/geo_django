from django.shortcuts import render, get_object_or_404
from .models import Etablissement
from django.shortcuts import render, redirect
from .forms import EtablissementForm
from django.http import JsonResponse
from .models import Etablissement
from .models import Commune
from django.core.serializers import serialize
from django.http import HttpResponse



def liste(request):
    etablissements = Etablissement.objects.all()
    return render(request, 'etablissement_list.html', {
        'etablissements': etablissements
    })

def detail_etablissement(request, id):
    etablissement = get_object_or_404(Etablissement, id=id)
    return render(request, 'details.html', {
        'etablissement': etablissement
    })

def home(request):
    return render(request, 'home.html')
def creer_etablissement(request):
    if request.method == 'POST':
        form = EtablissementForm(request.POST)
        if form.is_valid():
            nom = form.cleaned_data['nom']
            categorie = form.cleaned_data['categorie']
            etablissement = Etablissement(nom=nom, categorie=categorie)
            etablissement.save()
            return redirect('liste_etablissements')
    else:
        form = EtablissementForm()
    return render(request, 'creer_etablissement.html', {'form': form})


def carte(request):
    return render(request, 'carte.html')    


def geoJSON(request):
    features = []

    etablissements = Etablissement.objects.select_related('categorie', 'commune').all()

    for eta in etablissements:
        if eta.geom is None:
            continue  # on ignore les établissements sans position

        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [eta.geom.x, eta.geom.y]  # [longitude, latitude]
            },
            "properties": {
                "nom": eta.nom,
                "categorie": eta.categorie.nom if eta.categorie else None,
                "commune": eta.commune.nom if eta.commune else None
            }
        })

    return JsonResponse({
        "type": "FeatureCollection",
        "features": features
    })

def communes_geojson(request):
    data = serialize(
        "geojson",
        Commune.objects.all(),
        geometry_field="poly",
        fields=("nom",),
    )
    return HttpResponse(data, content_type="application/json")