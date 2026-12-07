import type { ComponentType } from 'react';
import type { Screen } from '../navigation';
import { MuralPage } from './mural/MuralPage';
import { DevicesPage } from './devices/DevicesPage';
import { LocationsPage } from './locations/LocationsPage';
import { WatchlistsPage } from './watchlists/WatchlistsPage';
import { FacesPage } from './faces/FacesPage';
import { PlatesPage } from './plates/PlatesPage';
import { AlertsPage } from './alerts/AlertsPage';
import { TraitsPage } from './traits/TraitsPage';
import { UsersPage } from './users/UsersPage';
import { SettingsPage } from './settings/SettingsPage';
import { MatrixPage } from './matrix/MatrixPage';
import { AuditPage } from './audit/AuditPage';
import { EnginesPage } from './engines/EnginesPage';
import { AnalyticsPage } from './analytics/AnalyticsPage';
import { DashboardPage } from './dashboard/DashboardPage';
import { PeoplePage } from './identity/PeoplePage';
import { VehiclesPage } from './identity/VehiclesPage';
import { ProfilePage } from './profile/ProfilePage';

/**
 * Telas já desenhadas, por id do menu. Ao criar uma tela nova:
 * 1) crie o componente em src/pages/MinhaTela.tsx
 * 2) registre aqui: { alertas: AlertasPage }
 * Itens sem entrada aqui usam a tela provisória.
 */
export const PAGES: Partial<Record<string, ComponentType<{ screen: Screen }>>> = {
  painel: DashboardPage,
  mural: MuralPage,
  disp: DevicesPage,
  locais: LocationsPage,
  watch: WatchlistsPage,
  faces: FacesPage,
  placas: PlatesPage,
  alertas: AlertsPage,
  caracteristicas: TraitsPage,
  users: UsersPage,
  config: SettingsPage,
  matriz: MatrixPage,
  auditoria: AuditPage,
  engines: EnginesPage,
  analiticos: AnalyticsPage,
  pessoas: PeoplePage,
  veic: VehiclesPage,
  perfil: ProfilePage,
};
