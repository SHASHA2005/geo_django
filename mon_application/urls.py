from django.urls import path
from . import views

urlpatterns = [
    path('etablissements/', views.liste, name='etablissement-liste'),
    path('etablissements/<int:id>/', views.detail_etablissement, name='etablissement-detail'),
    path('etablissements/home/', views.home, name='etablissement-home'),
    path('creer_etablissement/', views.creer_etablissement, name='creer_etablissement'),
    path('carte/', views.carte, name='carte'),
]