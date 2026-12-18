from django.contrib.gis.db import models

class Categorie(models.Model):
    nom = models.CharField(max_length=100, unique=True)
    class Meta:
        ordering=['nom']

    def __str__(self):
        return self.nom


class Etablissement(models.Model):
    nom = models.CharField(max_length=180)
    categorie = models.ForeignKey(Categorie, on_delete=models.PROTECT)
    geom = models.PointField(srid=4326,null=True,blank=True)
    commune =models.ForeignKey('Commune', on_delete=models.PROTECT,null=True,blank=True)

    def __str__(self):
        return f"{self.nom} ({self.categorie.nom})"

class Commune(models.Model):
    nom = models.CharField(max_length=100, unique=True)
    poly = models.MultiPolygonField(srid=4326,null=True,blank=True)
    class Meta:
        ordering=['nom']



    def __str__(self):
        return self.nom 

class carte(models.Model):
    nom = models.CharField(max_length=100, unique=True)
    poly = models.MultiPolygonField(srid=4326,null=True,blank=True)
    class Meta:
        ordering=['nom']



    def __str__(self):
        return self.nom