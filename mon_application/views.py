from django.shortcuts import render, get_object_or_404
from .models import Etablissement
from django.shortcuts import render, redirect
from .forms import EtablissementForm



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