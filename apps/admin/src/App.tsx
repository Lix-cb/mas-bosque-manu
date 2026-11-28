import { BrowserRouter } from 'react-router-dom';

import { SessionProvider } from './context/session-provider';
import { AppRoutes } from './navigation/app-routes';

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </SessionProvider>
  );
}
