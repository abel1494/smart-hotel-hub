import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';
import '../state/app_state.dart';
import '../widgets/app_button.dart';
import '../widgets/caelum_logo.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.appState});

  final AppState appState;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (widget.appState.busy) return;
    final form = _formKey.currentState;
    if (form == null || !form.validate()) return;
    FocusScope.of(context).unfocus();
    await widget.appState.login(
      _emailController.text,
      _passwordController.text,
    );
  }

  @override
  Widget build(BuildContext context) {
    final error = widget.appState.loginError;
    return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight),
                child: IntrinsicHeight(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 28, 24, 16),
                    child: Column(
                      children: [
                        _buildBrand(),
                        const SizedBox(height: 28),
                        _buildForm(error),
                        const Spacer(),
                        Padding(
                          padding: const EdgeInsets.only(top: 24, bottom: 4),
                          child: Text(
                            'Need shift access? Contact Front Desk Duty Manager.',
                            textAlign: TextAlign.center,
                            style: AppTextStyles.body.copyWith(
                              color: AppColors.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _buildBrand() {
    return Column(
      children: [
        const CaelumLogo(width: 72),
        const SizedBox(height: 8),
        Text(
          'CAELUM',
          style: AppTextStyles.displayMobile.copyWith(letterSpacing: 5.5),
        ),
        const SizedBox(height: 2),
        Text(
          'URBAN STAY',
          style: AppTextStyles.labelSm.copyWith(
            letterSpacing: 3.5,
            color: AppColors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          'Above the Bustle, Beyond Comfort',
          style: AppTextStyles.body.copyWith(
            fontFamily: 'Playfair',
            fontStyle: FontStyle.italic,
            color: AppColors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          decoration: BoxDecoration(
            color: AppColors.surfaceContainer,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: AppColors.outlineVariant),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 8,
                height: 8,
                decoration: const BoxDecoration(
                  color: AppColors.accent,
                  shape: BoxShape.circle,
                ),
              ),
              const SizedBox(width: 8),
              Text('Staff Portal', style: AppTextStyles.labelSm),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildForm(String? error) {
    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Staff Email', style: AppTextStyles.label),
          const SizedBox(height: 6),
          TextFormField(
            key: const Key('emailField'),
            controller: _emailController,
            enabled: !widget.appState.busy,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.email],
            autocorrect: false,
            style: AppTextStyles.bodyLarge,
            onChanged: (_) => widget.appState.clearLoginError(),
            decoration: const InputDecoration(
              hintText: 'name@caelumstay.com',
              prefixIcon: Icon(Icons.mail_outline),
            ),
            validator: (value) {
              final email = (value ?? '').trim();
              if (email.isEmpty) return 'Enter your staff email.';
              if (!email.contains('@') || !email.contains('.')) {
                return 'Enter a valid email address.';
              }
              return null;
            },
          ),
          const SizedBox(height: 16),
          Text('Password', style: AppTextStyles.label),
          const SizedBox(height: 6),
          TextFormField(
            key: const Key('passwordField'),
            controller: _passwordController,
            enabled: !widget.appState.busy,
            obscureText: _obscurePassword,
            textInputAction: TextInputAction.done,
            autofillHints: const [AutofillHints.password],
            autocorrect: false,
            enableSuggestions: false,
            style: AppTextStyles.bodyLarge,
            onChanged: (_) => widget.appState.clearLoginError(),
            onFieldSubmitted: (_) => _submit(),
            decoration: InputDecoration(
              hintText: 'Enter shift password',
              prefixIcon: const Icon(Icons.lock_outline),
              suffixIcon: IconButton(
                tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                ),
              ),
            ),
            validator: (value) {
              if ((value ?? '').isEmpty) return 'Enter your password.';
              return null;
            },
          ),
          if (error != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.errorContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.error_outline,
                    size: 20,
                    color: AppColors.onErrorContainer,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      error,
                      style: AppTextStyles.body.copyWith(
                        color: AppColors.onErrorContainer,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 20),
          AppButton(
            key: const Key('signInButton'),
            label: 'Sign In',
            loading: widget.appState.busy,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}
