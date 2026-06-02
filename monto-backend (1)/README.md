# 🌍 Monto Backend — Guide de démarrage

## Prérequis
- Node.js 18+ installé
- PostgreSQL 14+ installé (ou compte Railway/Render gratuit)

---

## 1. Installation locale

```bash
# Cloner ou copier le dossier monto/backend
cd monto/backend

# Installer les dépendances
npm install

# Copier le fichier de config
cp .env.example .env

# Remplir le fichier .env avec tes valeurs
# (DATABASE_URL, JWT_SECRET, AT_API_KEY, etc.)
nano .env
```

---

## 2. Créer la base de données

```bash
# Créer la base PostgreSQL (si local)
psql -U postgres -c "CREATE DATABASE monto_db;"

# Lancer la migration (crée toutes les tables)
npm run migrate
```

---

## 3. Lancer le serveur

```bash
# Mode développement (redémarre automatiquement)
npm run dev

# Mode production
npm start
```

Le serveur démarre sur : http://localhost:3000

---

## 4. Déploiement gratuit sur Railway

1. Va sur https://railway.app et crée un compte
2. Clique "New Project" → "Deploy from GitHub"
3. Connecte ton dépôt GitHub
4. Ajoute une base PostgreSQL : "Add Service" → "PostgreSQL"
5. Copie la variable DATABASE_URL dans les variables d'environnement
6. Ajoute toutes les variables de .env.example
7. Railway déploie automatiquement à chaque push

---

## 5. Routes API disponibles

### Auth
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/auth/register | Créer un compte |
| POST | /api/auth/login | Se connecter |
| GET | /api/auth/me | Mon profil |

### Trajets
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/trips/search?from=Dakar&to=Thiès&date=2026-06-05 | Rechercher des trajets |
| POST | /api/trips | Publier un trajet |
| GET | /api/trips/:id | Détail d'un trajet |
| GET | /api/trips/my/trips | Mes trajets (conducteur) |
| PATCH | /api/trips/:id/cancel | Annuler un trajet |

### Réservations
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/bookings | Réserver une place |
| GET | /api/bookings/my | Mes réservations |
| PATCH | /api/bookings/:id/cancel | Annuler une réservation |

### Colis
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/parcels | Envoyer un colis |
| GET | /api/parcels/my | Mes colis |
| PATCH | /api/parcels/:code/deliver | Confirmer la livraison |

### Véhicules
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/vehicles | Ajouter un véhicule |
| GET | /api/vehicles/my | Mes véhicules |
| PUT | /api/vehicles/:id | Modifier un véhicule |
| DELETE | /api/vehicles/:id | Supprimer un véhicule |

### Messages
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/messages | Envoyer un message |
| GET | /api/messages/conversation/:userId | Conversation |
| GET | /api/messages/inbox | Boîte de réception |

### Avis
| Méthode | Route | Description |
|---------|-------|-------------|
| POST | /api/reviews | Laisser un avis |
| GET | /api/reviews/user/:userId | Avis d'un utilisateur |

### Admin (token admin requis)
| Méthode | Route | Description |
|---------|-------|-------------|
| GET | /api/admin/stats | Statistiques globales |
| GET | /api/admin/users | Liste utilisateurs |
| PATCH | /api/admin/users/:id/verify | Valider conducteur |
| PATCH | /api/admin/users/:id/suspend | Suspendre/réactiver |
| GET | /api/admin/trips | Tous les trajets |

---

## 6. Paiements mobiles - Intégration

### Wave (Sénégal)
- Inscription : https://www.wave.com/fr/business/
- Documentation API : https://docs.wave.com
- Test en sandbox disponible

### Orange Money
- Inscription : https://developer.orange.com
- Produit : "Orange Money API"
- Disponible au Sénégal, CI, Mali, Burkina, Guinée

### AfricasTalking (SMS)
- Inscription : https://africastalking.com
- Mode sandbox gratuit pour les tests
- Couvre : Sénégal, Côte d'Ivoire, Ghana, Kenya, Nigeria...

---

## 7. App mobile React Native - prochaine étape

```bash
# Installer Expo
npm install -g expo-cli

# Créer l'app
expo init monto-app --template blank

# Installer les dépendances principales
cd monto-app
npm install @react-navigation/native @react-navigation/stack
npm install axios @react-native-async-storage/async-storage
npm install react-native-maps
```

---

## 8. Créer le premier admin

```sql
-- Après le premier register, mettre à jour en base :
UPDATE users SET is_admin = TRUE, is_verified = TRUE
WHERE phone = '+221XXXXXXXXX';
```

*Note: Ajouter la colonne is_admin à la migration si besoin :*
```sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;
```

---

## Support
Pour toute question sur ce code, contacte ton équipe technique.
Monto — Voyager ensemble en Afrique 🌍
