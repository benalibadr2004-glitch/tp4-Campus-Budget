import React, { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

// ---------- Types et données ----------
type Categorie = 'Cours' | 'Transport' | 'Vie';
type Filtre = 'toutes' | 'attente';

type Depense = {
  id: number;
  libelle: string;
  montant: number;
  categorie: Categorie;
  validee: boolean;
};

const BUDGET = 200;
const CATEGORIES: Categorie[] = ['Cours', 'Transport', 'Vie'];

const DEPENSES_INITIALES: Depense[] = [
  { id: 1, libelle: 'Cahier', montant: 35, categorie: 'Cours', validee: true },
  { id: 2, libelle: 'Transport', montant: 20, categorie: 'Transport', validee: false },
  { id: 3, libelle: 'Livre', montant: 120, categorie: 'Cours', validee: true },
  { id: 4, libelle: 'Café', montant: 15, categorie: 'Vie', validee: false },
];

// ---------- Utilitaires ----------
const arrondir = (n: number) => Math.round(n * 100) / 100;
const formater = (n: number) => String(arrondir(n)).replace('.', ',');

type ResultatValidation =
  | { ok: true; libelle: string; montant: number }
  | { ok: false; message: string };

function valider(libelleSaisi: string, montantSaisi: string): ResultatValidation {
  const libelle = libelleSaisi.trim();
  if (libelle === '') {
    return { ok: false, message: 'Le libellé ne peut pas être vide.' };
  }

  const texte = montantSaisi.trim().replace(',', '.');
  if (texte === '') {
    return { ok: false, message: 'Le montant est obligatoire.' };
  }
  // Uniquement chiffres et un séparateur décimal (refuse -4, abc, 1e3, etc.)
  if (!/^\d+(\.\d+)?$/.test(texte)) {
    return {
      ok: false,
      message: 'Le montant doit être un nombre positif (ex. 12.5 ou 12,5).',
    };
  }
  const decimales = texte.includes('.') ? texte.split('.')[1].length : 0;
  if (decimales > 2) {
    return {
      ok: false,
      message: 'Le montant ne peut avoir que 2 chiffres après la virgule.',
    };
  }
  const montant = parseFloat(texte);
  if (montant <= 0) {
    return { ok: false, message: 'Le montant doit être strictement supérieur à 0.' };
  }
  return { ok: true, libelle, montant };
}

// ---------- Composant principal ----------
export default function App() {
  const [depenses, setDepenses] = useState<Depense[]>(DEPENSES_INITIALES);
  const [libelle, setLibelle] = useState('');
  const [montantTexte, setMontantTexte] = useState('');
  const [categorie, setCategorie] = useState<Categorie>('Cours');
  const [editId, setEditId] = useState<number | null>(null);
  const [erreur, setErreur] = useState('');
  const [filtre, setFiltre] = useState<Filtre>('toutes');

  // Compteur d'identifiants : ne revient jamais en arrière (pas de doublon)
  const prochainId = useRef(
    Math.max(0, ...DEPENSES_INITIALES.map((d) => d.id)) + 1
  );

  // ----- Statistiques (toujours sur TOUTES les dépenses) -----
  const stats = useMemo(() => {
    const total = arrondir(depenses.reduce((s, d) => s + d.montant, 0));
    const valide = arrondir(
      depenses.filter((d) => d.validee).reduce((s, d) => s + d.montant, 0)
    );
    const attente = arrondir(
      depenses.filter((d) => !d.validee).reduce((s, d) => s + d.montant, 0)
    );
    const restant = arrondir(BUDGET - total);
    return { nombre: depenses.length, total, valide, attente, restant };
  }, [depenses]);

  const messageBudget =
    stats.restant >= 0
      ? `Budget restant : ${formater(stats.restant)} MAD`
      : `Budget dépassé de ${formater(Math.abs(stats.restant))} MAD`;
  const depasse = stats.restant < 0;

  // ----- Liste visible (le filtre n'affecte que l'affichage) -----
  const depensesVisibles =
    filtre === 'attente' ? depenses.filter((d) => !d.validee) : depenses;

  // ----- Gestion du formulaire -----
  const reinitialiserFormulaire = () => {
    setLibelle('');
    setMontantTexte('');
    setCategorie('Cours');
    setEditId(null);
    setErreur('');
  };

  const soumettre = () => {
    const resultat = valider(libelle, montantTexte);
    if (!resultat.ok) {
      setErreur(resultat.message);
      return;
    }

    if (editId === null) {
      // Mode ajout
      const nouvelle: Depense = {
        id: prochainId.current++,
        libelle: resultat.libelle,
        montant: resultat.montant,
        categorie,
        validee: false,
      };
      setDepenses((prev) => [...prev, nouvelle]);
    } else {
      // Mode modification : même id, nouvel objet (immuable)
      setDepenses((prev) =>
        prev.map((d) =>
          d.id === editId
            ? { ...d, libelle: resultat.libelle, montant: resultat.montant, categorie }
            : d
        )
      );
    }
    reinitialiserFormulaire();
  };

  const commencerModification = (d: Depense) => {
    setEditId(d.id);
    setLibelle(d.libelle);
    setMontantTexte(String(d.montant));
    setCategorie(d.categorie);
    setErreur('');
  };

  const basculerStatut = (id: number) => {
    setDepenses((prev) =>
      prev.map((d) => (d.id === id ? { ...d, validee: !d.validee } : d))
    );
  };

  const supprimer = (id: number) => {
    setDepenses((prev) => prev.filter((d) => d.id !== id));
    // Si on supprime l'élément en cours d'édition, on quitte le mode édition
    if (editId === id) {
      reinitialiserFormulaire();
    }
  };

  // ----- Interface -----
  const entete = (
    <View>
      <View style={styles.banniere}>
        <Text style={styles.titre}>CampusBudget</Text>
      </View>
      <Text style={styles.sousTitre}>Mes dépenses étudiantes</Text>

      {/* Statistiques */}
      <View style={styles.statsBox}>
        <Text style={styles.statsTotal}>Total : {formater(stats.total)} MAD</Text>
        <Text style={[styles.statsBudget, depasse && styles.statsDepasse]}>
          {messageBudget}
        </Text>
        <View style={styles.statsLigne}>
          <Text style={styles.statsItem}>Dépenses : {stats.nombre}</Text>
          <Text style={styles.statsItem}>Validé : {formater(stats.valide)} MAD</Text>
          <Text style={styles.statsItem}>En attente : {formater(stats.attente)} MAD</Text>
        </View>
      </View>

      {/* Formulaire */}
      <View style={styles.formulaire}>
        <Text style={styles.formTitre}>
          {editId === null ? 'Nouvelle dépense' : 'Modifier la dépense'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Libellé"
          value={libelle}
          onChangeText={setLibelle}
        />
        <TextInput
          style={styles.input}
          placeholder="Montant (MAD)"
          value={montantTexte}
          onChangeText={setMontantTexte}
          keyboardType="numeric"
        />
        <View style={styles.rangee}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setCategorie(c)}
              style={[styles.chip, categorie === c && styles.chipActif]}
            >
              <Text style={[styles.chipTexte, categorie === c && styles.chipTexteActif]}>
                {c}
              </Text>
            </Pressable>
          ))}
        </View>

        {erreur !== '' && <Text style={styles.erreur}>{erreur}</Text>}

        <Pressable style={styles.boutonPrincipal} onPress={soumettre}>
          <Text style={styles.boutonPrincipalTexte}>
            {editId === null ? 'Ajouter' : 'Enregistrer'}
          </Text>
        </Pressable>
        {editId !== null && (
          <Pressable style={styles.boutonAnnuler} onPress={reinitialiserFormulaire}>
            <Text style={styles.boutonAnnulerTexte}>Annuler</Text>
          </Pressable>
        )}
      </View>

      {/* Filtres */}
      <View style={styles.rangee}>
        <Pressable
          onPress={() => setFiltre('toutes')}
          style={[styles.filtre, filtre === 'toutes' && styles.filtreActif]}
        >
          <Text style={[styles.filtreTexte, filtre === 'toutes' && styles.filtreTexteActif]}>
            Toutes
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setFiltre('attente')}
          style={[styles.filtre, filtre === 'attente' && styles.filtreActif]}
        >
          <Text style={[styles.filtreTexte, filtre === 'attente' && styles.filtreTexteActif]}>
            En attente
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const renderCarte = ({ item }: { item: Depense }) => (
    <View style={[styles.carte, editId === item.id && styles.carteEdition]}>
      <Text style={styles.carteTitre}>
        {item.libelle} : {formater(item.montant)} MAD
      </Text>
      <Text style={styles.carteSousTitre}>
        {item.categorie} | {item.validee ? 'Validée' : 'En attente'}
      </Text>
      <View style={styles.rangeeActions}>
        <Pressable style={styles.action} onPress={() => basculerStatut(item.id)}>
          <Text style={styles.actionTexte}>
            {item.validee ? 'Remettre en attente' : 'Valider'}
          </Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => commencerModification(item)}>
          <Text style={styles.actionTexte}>Modifier</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => supprimer(item.id)}>
          <Text style={[styles.actionTexte, styles.actionSupprimer]}>Supprimer</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.ecran}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={styles.ecran}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          data={depensesVisibles}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCarte}
          ListHeaderComponent={entete}
          ListEmptyComponent={
            <Text style={styles.vide}>
              {depenses.length === 0
                ? 'Aucune dépense enregistrée.'
                : 'Aucune dépense en attente.'}
            </Text>
          }
          contentContainerStyle={styles.contenu}
          keyboardShouldPersistTaps="handled"
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- Styles ----------
const BLEU = '#003399';
const BLEU_CLAIR = '#e8eefc';

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: '#f3f7ff' },
  contenu: { padding: 16, paddingBottom: 40 },

  banniere: {
    backgroundColor: BLEU,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Platform.OS === 'android' ? 24 : 0,
  },
  titre: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  sousTitre: { textAlign: 'center', color: '#555', marginVertical: 8 },

  statsBox: {
    backgroundColor: BLEU_CLAIR,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#c5d3f5',
  },
  statsTotal: { fontSize: 20, fontWeight: 'bold', color: '#0b2a6b', textAlign: 'center' },
  statsBudget: { fontSize: 15, color: BLEU, textAlign: 'center', marginTop: 2 },
  statsDepasse: { color: '#c62828', fontWeight: 'bold' },
  statsLigne: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 4,
  },
  statsItem: { fontSize: 12, color: '#333' },

  formulaire: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#d6def0',
  },
  formTitre: { fontWeight: 'bold', marginBottom: 8, color: '#0b2a6b' },
  input: {
    borderWidth: 1,
    borderColor: '#b9c6e6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    backgroundColor: '#fafcff',
  },
  rangee: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  chip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BLEU,
    alignItems: 'center',
  },
  chipActif: { backgroundColor: BLEU },
  chipTexte: { color: BLEU },
  chipTexteActif: { color: '#fff', fontWeight: 'bold' },
  erreur: { color: '#c62828', marginBottom: 8 },
  boutonPrincipal: {
    backgroundColor: BLEU,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  boutonPrincipalTexte: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  boutonAnnuler: {
    marginTop: 8,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#888',
  },
  boutonAnnulerTexte: { color: '#444' },

  filtre: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#e3e9f7',
  },
  filtreActif: { backgroundColor: BLEU },
  filtreTexte: { color: BLEU, fontWeight: 'bold' },
  filtreTexteActif: { color: '#fff' },

  carte: {
    backgroundColor: BLEU_CLAIR,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#c5d3f5',
  },
  carteEdition: { borderColor: '#f9a825', borderWidth: 2 },
  carteTitre: { fontSize: 16, fontWeight: 'bold', color: '#0b2a6b' },
  carteSousTitre: { color: '#555', marginTop: 2, marginBottom: 8 },
  rangeeActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#b9c6e6',
  },
  actionTexte: { color: BLEU, fontWeight: '600' },
  actionSupprimer: { color: '#c62828' },

  vide: { textAlign: 'center', color: '#666', marginTop: 24, fontStyle: 'italic' },
});