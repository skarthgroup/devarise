import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getFirestore, type Firestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyDOBxj54415XiZrS26hTP-zfQ6tOeHBXKQ',
  authDomain: 'trade-reports-fbb23.firebaseapp.com',
  projectId: 'trade-reports-fbb23',
  storageBucket: 'trade-reports-fbb23.firebasestorage.app',
  messagingSenderId: '137607453058',
  appId: '1:137607453058:web:ecef8ea41a8075262ad79b',
  measurementId: 'G-2XVRSLJLC4',
}

export const app: FirebaseApp = initializeApp(firebaseConfig)
export const db: Firestore = getFirestore(app)
