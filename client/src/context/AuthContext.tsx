import { createContext, useContext, useState, ReactNode } from "react";

type User = {
firstName?: string;
lastName?: string;
email?: string;
city?: string;
age?: string;
isPremium?: boolean;
};

type StoredUser = User & {
password: string;
};

type AuthResult = {
ok: boolean;
error?: string;
};

type RegisterData = {
firstName: string;
lastName: string;
email: string;
password: string;
city?: string;
age?: string;
};

type AuthContextType = {
user: User | null;
isAuthenticated: boolean;
login: (email: string, password: string) => AuthResult;
register: (data: RegisterData) => AuthResult;
logout: () => void;
updateProfile: (updates: Partial<User>) => void;
activatePremium: () => void;
deactivatePremium: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USERS_STORAGE_KEY = "novara_users";
const SESSION_STORAGE_KEY = "novara_user";

function normalizeEmail(email: string) {
return email.trim().toLowerCase();
}

function sanitizeUser(user: StoredUser): User {
return {
firstName: user.firstName || "",
lastName: user.lastName || "",
email: user.email || "",
city: user.city || "",
age: user.age || "",
isPremium: !!user.isPremium,
};
}

function getStoredUsers(): StoredUser[] {
const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);

try {
if (rawUsers) {
const parsed = JSON.parse(rawUsers);
if (Array.isArray(parsed)) return parsed;
}
} catch {
// ignore
}

const rawLegacyUser = localStorage.getItem(SESSION_STORAGE_KEY);

try {
if (rawLegacyUser) {
const parsedLegacyUser = JSON.parse(rawLegacyUser);

if (
parsedLegacyUser &&
typeof parsedLegacyUser === "object" &&
parsedLegacyUser.email
) {
return [
{
firstName: parsedLegacyUser.firstName || "",
lastName: parsedLegacyUser.lastName || "",
email: parsedLegacyUser.email || "",
password: parsedLegacyUser.password || "",
city: parsedLegacyUser.city || "",
age: parsedLegacyUser.age || "",
isPremium: !!parsedLegacyUser.isPremium,
},
];
}
}
} catch {
// ignore
}

return [];
}

function saveStoredUsers(users: StoredUser[]) {
localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function getStoredSessionUser(): User | null {
const raw = localStorage.getItem(SESSION_STORAGE_KEY);
if (!raw) return null;

try {
return JSON.parse(raw);
} catch {
return null;
}
}

export function AuthProvider({ children }: { children: ReactNode }) {
const [user, setUser] = useState<User | null>(getStoredSessionUser);

function saveSessionUser(nextUser: User | null) {
setUser(nextUser);

if (nextUser) {
localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextUser));
} else {
localStorage.removeItem(SESSION_STORAGE_KEY);
}
}

function login(email: string, password: string): AuthResult {
const cleanEmail = normalizeEmail(email);
const cleanPassword = password.trim();

if (!cleanEmail || !cleanPassword) {
return {
ok: false,
error: "Bitte E-Mail und Passwort eingeben.",
};
}

const users = getStoredUsers();
const existingUser = users.find(
(entry) => normalizeEmail(entry.email || "") === cleanEmail
);

if (!existingUser) {
return {
ok: false,
error: "Kein Konto mit dieser E-Mail gefunden.",
};
}

if (existingUser.password !== cleanPassword) {
return {
ok: false,
error: "Das Passwort ist nicht korrekt.",
};
}

saveSessionUser(sanitizeUser(existingUser));
return { ok: true };
}

function register(data: RegisterData): AuthResult {
const cleanData = {
firstName: data.firstName.trim(),
lastName: data.lastName.trim(),
email: normalizeEmail(data.email),
password: data.password.trim(),
city: data.city?.trim() || "",
age: data.age?.trim() || "",
};

if (!cleanData.firstName || !cleanData.lastName) {
return {
ok: false,
error: "Bitte Vorname und Nachname eingeben.",
};
}

if (!cleanData.email || !cleanData.password) {
return {
ok: false,
error: "Bitte E-Mail und Passwort eingeben.",
};
}

if (cleanData.password.length < 6) {
return {
ok: false,
error: "Das Passwort muss mindestens 6 Zeichen lang sein.",
};
}

const users = getStoredUsers();

const alreadyExists = users.some(
(entry) => normalizeEmail(entry.email || "") === cleanData.email
);

if (alreadyExists) {
return {
ok: false,
error: "Ein Konto mit dieser E-Mail existiert bereits.",
};
}

const newStoredUser: StoredUser = {
firstName: cleanData.firstName,
lastName: cleanData.lastName,
email: cleanData.email,
password: cleanData.password,
city: cleanData.city,
age: cleanData.age,
isPremium: false,
};

const updatedUsers = [...users, newStoredUser];
saveStoredUsers(updatedUsers);
saveSessionUser(sanitizeUser(newStoredUser));

return { ok: true };
}

function logout() {
saveSessionUser(null);
}

function updateProfile(updates: Partial<User>) {
if (!user?.email) return;

const users = getStoredUsers();
const currentEmail = normalizeEmail(user.email);

const updatedUsers = users.map((entry) => {
if (normalizeEmail(entry.email || "") !== currentEmail) {
return entry;
}

return {
...entry,
firstName: updates.firstName ?? entry.firstName,
lastName: updates.lastName ?? entry.lastName,
city: updates.city ?? entry.city,
age: updates.age ?? entry.age,
email: entry.email,
password: entry.password,
isPremium: entry.isPremium,
};
});

saveStoredUsers(updatedUsers);

const nextUser: User = {
...user,
firstName: updates.firstName ?? user.firstName,
lastName: updates.lastName ?? user.lastName,
city: updates.city ?? user.city,
age: updates.age ?? user.age,
email: user.email,
isPremium: user.isPremium,
};

saveSessionUser(nextUser);
}

function activatePremium() {
if (!user?.email) return;

const users = getStoredUsers();
const currentEmail = normalizeEmail(user.email);

const updatedUsers = users.map((entry) => {
if (normalizeEmail(entry.email || "") !== currentEmail) {
return entry;
}

return {
...entry,
isPremium: true,
};
});

saveStoredUsers(updatedUsers);

const nextUser: User = {
...user,
isPremium: true,
};

saveSessionUser(nextUser);
}

function deactivatePremium() {
if (!user?.email) return;

const users = getStoredUsers();
const currentEmail = normalizeEmail(user.email);

const updatedUsers = users.map((entry) => {
if (normalizeEmail(entry.email || "") !== currentEmail) {
return entry;
}

return {
...entry,
isPremium: false,
};
});

saveStoredUsers(updatedUsers);

const nextUser: User = {
...user,
isPremium: false,
};

saveSessionUser(nextUser);
}

return (
<AuthContext.Provider
value={{
user,
isAuthenticated: !!user,
login,
register,
logout,
updateProfile,
activatePremium,
deactivatePremium,
}}
>
{children}
</AuthContext.Provider>
);
}

export function useAuth() {
const context = useContext(AuthContext);

if (!context) {
throw new Error("useAuth must be used inside AuthProvider");
}

return context;
}
