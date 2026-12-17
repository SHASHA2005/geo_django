from django.contrib import admin
from mon_application.models import Etablissement, Categorie

admin.site.register(Categorie)
admin.site.register(Etablissement)