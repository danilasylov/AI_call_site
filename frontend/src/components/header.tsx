"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Box, IconButton, Typography, InputBase, Badge, Menu, 
  MenuItem, Avatar, Button, Toolbar, AppBar, Divider, 
  ListItemIcon, ListItemText 
} from "@mui/material";
import { 
  Search, Notifications, AccountCircle, Menu as MenuIcon, 
  Settings, Logout, MoreVert, Circle 
} from "@mui/icons-material";
import { supabase } from "@/lib/supabase";

export function Header() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setEmail(user.email ?? "Пользователь");
      }
    });
  }, []);

  const handleOpenUserMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleCloseUserMenu = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    handleCloseUserMenu();
  };

  return (
    <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Toolbar sx={{ display: 'flex', justifyContent: 'space-between', px: { xs: 2, lg: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1, gap: 2 }}>
          <IconButton edge="start" color="inherit" sx={{ display: { md: 'none' } }}>
            <MenuIcon />
          </IconButton>
          
          <Box sx={{ 
            display: { xs: 'none', md: 'flex' }, 
            alignItems: 'center', bgcolor: 'action.hover', 
            px: 2, py: 0.5, borderRadius: 2, width: '100%', maxWidth: 400 
          }}>
            <Search fontSize="small" sx={{ color: 'text.secondary', mr: 1 }} />
            <InputBase 
              placeholder="Поиск..." 
              fullWidth 
              sx={{ fontSize: '0.875rem' }}
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton color="inherit">
            <Badge color="error" variant="dot">
              <Notifications />
            </Badge>
          </IconButton>

          <Button
            onClick={handleOpenUserMenu}
            sx={{ 
              ml: 1, px: 1.5, py: 0.75, borderRadius: 50, 
              bgcolor: 'action.selected', color: 'text.primary',
              '&:hover': { bgcolor: 'action.hover' },
              textTransform: 'none'
            }}
            startIcon={<AccountCircle />}
          >
            <Typography variant="body2" fontWeight={600} sx={{ display: { xs: 'none', sm: 'block' }, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {email || "Загрузка..."}
            </Typography>
          </Button>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleCloseUserMenu}
            PaperProps={{ 
              sx: { minWidth: 200, mt: 1, borderRadius: 2, boxShadow: 6, backgroundImage: 'none' } 
            }}
          >
            <Box sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle2" fontWeight={700}>Мой аккаунт</Typography>
              {email && <Typography variant="caption" color="text.secondary">{email}</Typography>}
            </Box>
            <Divider />
            <MenuItem onClick={() => { router.push('/settings'); handleCloseUserMenu(); }}>
              <ListItemIcon><Settings fontSize="small" /></ListItemIcon>
              <ListItemText><Typography variant="body2">Настройки</Typography></ListItemText>
            </MenuItem>
            <MenuItem onClick={handleCloseUserMenu}>
              <ListItemIcon><Circle sx={{ fontSize: 10 }} /></ListItemIcon>
              <ListItemText><Typography variant="body2">Поддержка</Typography></ListItemText>
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
              <ListItemIcon><Logout fontSize="small" color="inherit" /></ListItemIcon>
              <ListItemText><Typography variant="body2">Выйти</Typography></ListItemText>
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
