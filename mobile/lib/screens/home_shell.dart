import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';
import '../state/app_state.dart';
import '../widgets/caelum_bottom_nav.dart';
import 'profile_tab.dart';
import 'scanner_tab.dart';
import 'tasks_tab.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key, required this.appState});

  final AppState appState;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _selectedIndex = 0;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.appState,
      builder: (context, _) {
        final user = widget.appState.session?.user;
        if (user == null) return const SizedBox.shrink();

        final tabs = <_StaffTab>[
          _StaffTab(
            nav: const CaelumNavItem(
              label: 'Tasks',
              icon: Icons.assignment_outlined,
              selectedIcon: Icons.assignment,
            ),
            page: TasksTab(
              key: const ValueKey('tasksTab'),
              appState: widget.appState,
            ),
          ),
          if (user.canVerifyQr)
            _StaffTab(
              nav: const CaelumNavItem(
                label: 'Scanner',
                icon: Icons.qr_code_scanner,
              ),
              page: ScannerTab(
                key: const ValueKey('scannerTab'),
                appState: widget.appState,
              ),
            ),
          _StaffTab(
            nav: const CaelumNavItem(
              label: 'Profile',
              icon: Icons.person_outline,
              selectedIcon: Icons.person,
            ),
            page: ProfileTab(
              key: const ValueKey('profileTab'),
              appState: widget.appState,
            ),
          ),
        ];

        final index = _selectedIndex < 0
            ? 0
            : _selectedIndex >= tabs.length
            ? tabs.length - 1
            : _selectedIndex;

        return Scaffold(
          backgroundColor: AppColors.surface,
          body: Column(
            children: [
              Expanded(child: tabs[index].page),
              CaelumBottomNav(
                items: tabs.map((tab) => tab.nav).toList(growable: false),
                currentIndex: index,
                onSelected: (next) => setState(() => _selectedIndex = next),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _StaffTab {
  const _StaffTab({required this.nav, required this.page});

  final CaelumNavItem nav;
  final Widget page;
}
