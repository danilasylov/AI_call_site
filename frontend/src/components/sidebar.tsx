"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { 
  Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Tooltip,
  IconButton, Avatar, Typography 
} from '@mui/material';
import { 
  MenuOpen, ChevronRight, Dashboard as DashboardIcon, SmartToy, LibraryBooks,
  History, Phone, Payment, Extension, Settings as SettingsIcon, Logout 
} from '@mui/icons-material';

const DRAWER_WIDTH_EXPANDED = 260;
const DRAWER_WIDTH_COLLAPSED = 65;

const MENU_ITEMS = [
  { id: 'dashboard', label: 'Дашборд', icon: <DashboardIcon />, href: '/' },
  { id: 'assistants', label: 'Ассистенты', icon: <SmartToy />, href: '/assistants' },
  { id: 'knowledge', label: 'База Знаний', icon: <LibraryBooks />, href: '/knowledge' },
  { id: 'history', label: 'История звонков', icon: <History />, href: '/logs' },
  { id: 'phones', label: 'Номера телефонов', icon: <Phone />, href: '/numbers' },
  { id: 'billing', label: 'Биллинг', icon: <Payment />, href: '/billing' },
  { id: 'integrations', label: 'Интеграции', icon: <Extension />, href: '/integrations' },
  { id: 'settings', label: 'Настройки', icon: <SettingsIcon />, href: '/settings' },
];

export function Sidebar() {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setEmail(user.email ?? "Пользователь");
      }
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const toggleDrawer = () => setDrawerOpen(!drawerOpen);

  return (
    <Drawer
      variant="permanent"
      open={drawerOpen}
      sx={{
        width: drawerOpen ? DRAWER_WIDTH_EXPANDED : DRAWER_WIDTH_COLLAPSED,
        flexShrink: 0,
        whiteSpace: 'nowrap',
        transition: (theme) => theme.transitions.create('width', {
          easing: theme.transitions.easing.sharp,
          duration: theme.transitions.duration.enteringScreen,
        }),
        '& .MuiDrawer-paper': {
          position: 'static',
          height: '100%',
          width: drawerOpen ? DRAWER_WIDTH_EXPANDED : DRAWER_WIDTH_COLLAPSED,
          transition: (theme) => theme.transitions.create('width', {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Box sx={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: drawerOpen ? 'space-between' : 'center', px: drawerOpen ? 2 : 0, borderBottom: '1px solid', borderColor: 'divider' }}>
        {drawerOpen && (
          <Typography variant="h6" sx={{ fontWeight: 800, color: 'primary.main', letterSpacing: 1 }}>
            VOICE<span style={{color: '#f8fafc'}}>AI</span>
          </Typography>
        )}
        <IconButton onClick={toggleDrawer} size="small">
          {drawerOpen ? <MenuOpen /> : <ChevronRight />}
        </IconButton>
      </Box>

      <List sx={{ pt: 2, px: drawerOpen ? 2 : 1 }}>
        {MENU_ITEMS.map((item) => {
          const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(`${item.href}`);
          
          const ListItemContent = (
            <ListItemButton
              component={Link}
              href={item.href}
              selected={isActive}
              sx={{
                minHeight: 44,
                borderRadius: 2,
                justifyContent: drawerOpen ? 'initial' : 'center',
                px: 2.5,
                mb: 0.5,
                color: isActive ? 'primary.main' : 'text.secondary',
                bgcolor: isActive ? 'rgba(99, 102, 241, 0.08)' : 'transparent',
                '&:hover': {
                  bgcolor: isActive ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255,255,255, 0.04)',
                }
              }}
            >
              <ListItemIcon sx={{ minWidth: 0, mr: drawerOpen ? 2 : 'auto', justifyContent: 'center', color: 'inherit' }}>
                {item.icon}
              </ListItemIcon>
              {drawerOpen && (
                <ListItemText 
                  primary={item.label} 
                  slotProps={{ primary: { sx: { fontSize: '0.875rem', fontWeight: isActive ? 600 : 500 } } }}
                />
              )}
            </ListItemButton>
          );

          return (
            <ListItem key={item.id} disablePadding sx={{ display: 'block' }}>
              {!drawerOpen ? (
                <Tooltip title={item.label} placement="right" arrow>
                  {ListItemContent}
                </Tooltip>
              ) : ListItemContent}
            </ListItem>
          );
        })}
      </List>

      <Box sx={{ mt: 'auto', p: drawerOpen ? 2 : 1, borderTop: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: drawerOpen ? 1.5 : 0, justifyContent: 'center' }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.dark', fontSize: '0.875rem', fontWeight: 600 }}>
          {email ? email.substring(0,2).toUpperCase() : 'U'}
        </Avatar>
        {drawerOpen && (
          <>
            <Box sx={{ flex: 1, overflow: 'hidden' }}>
              <Typography variant="body2" sx={{ fontWeight: 600, textOverflow: 'ellipsis', overflow: 'hidden' }}>Мой аккаунт</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {email || "Загрузка..."}
              </Typography>
            </Box>
            <IconButton onClick={handleLogout} size="small" color="error">
              <Logout fontSize="small" />
            </IconButton>
          </>
        )}
      </Box>
    </Drawer>
  );
}
