from django import forms
from .models import Etablissement,Categorie
class EtablissementForm(forms.Form):
    nom = forms.CharField(max_length=100, label="Nom de l'établissement")
    categorie= forms.ModelChoiceField(queryset=Categorie.objects.all(),label="Catégorie")
    







   


    

  
