import React, { createContext, useContext, useState, useEffect } from "react";
import { useAuth } from "./AuthContext";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { translations } from "@/locales/translations";

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const [language, setLanguage] = useState("en"); // "en", "ta", "te"
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.uid) {
      const fetchLanguage = async () => {
        try {
          const docRef = doc(db, "users", currentUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists() && docSnap.data().language) {
            setLanguage(docSnap.data().language);
          }
        } catch (error) {
          console.error("Error fetching language preference:", error);
        } finally {
          setLoading(false);
        }
      };
      fetchLanguage();
    } else {
      setLoading(false);
    }
  }, [currentUser]);

  const changeLanguage = async (newLang) => {
    setLanguage(newLang);
    if (currentUser?.uid) {
      try {
        const docRef = doc(db, "users", currentUser.uid);
        await setDoc(docRef, { language: newLang }, { merge: true });
      } catch (error) {
        console.error("Error saving language preference:", error);
      }
    }
  };

  const getLanguageName = (code) => {
    switch (code) {
      case "ta": return "தமிழ்";
      case "te": return "తెలుగు";
      case "en": default: return "English";
    }
  };

  // Translation function
  const t = (key) => {
    const langDict = translations[language] || translations["en"];
    return langDict[key] || translations["en"][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, getLanguageName, loading, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
