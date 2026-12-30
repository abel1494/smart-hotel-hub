import 'package:material_ui/material_ui.dart';

class AppColors {
  static const primary = Color(0xFF0D1E3B);
  static const secondary = Color(0xFF203565);
  static const surface = Color(0xFFF4F0E8);
  static const surfaceContainer = Color(0xFFE5CCB3);
  static const accent = Color(0xFFC5A28C);
  static const onPrimary = Color(0xFFF4F0E8);
  static const onSecondary = Color(0xFFF4F0E8);
  static const onSurface = Color(0xFF0D1E3B);
  static const onSurfaceVariant = Color(0xFF374766);
  static const surfaceContainerLow = Color(0xFFFEFCF8);
  static const surfaceContainerHigh = Color(0xFFEAD5BF);
  static const outline = Color(0xFF4F5E7F);
  static const outlineVariant = Color(0xFFC9C6BF);
  static const success = Color(0xFF1B5E20);
  static const onSuccess = Color(0xFFFFFFFF);
  static const successContainer = Color(0xFFD7F0D9);
  static const onSuccessContainer = Color(0xFF0B3B10);
  static const warning = Color(0xFF755846);
  static const onWarning = Color(0xFFFFFFFF);
  static const warningContainer = Color(0xFFFFEDE4);
  static const onWarningContainer = Color(0xFF2B1708);
  static const error = Color(0xFF93000A);
  static const onError = Color(0xFFFFFFFF);
  static const errorContainer = Color(0xFFFFDAD6);
  static const onErrorContainer = Color(0xFF410002);
}

class AppTextStyles {
  static const display = TextStyle(
    fontFamily: 'Playfair',
    fontSize: 36,
    fontWeight: FontWeight.w700,
    height: 44 / 36,
    letterSpacing: -0.5,
    color: AppColors.onSurface,
  );

  static const displayMobile = TextStyle(
    fontFamily: 'Playfair',
    fontSize: 28,
    fontWeight: FontWeight.w700,
    height: 34 / 28,
    letterSpacing: -0.25,
    color: AppColors.onSurface,
  );

  static const headline = TextStyle(
    fontFamily: 'Playfair',
    fontSize: 24,
    fontWeight: FontWeight.w700,
    height: 30 / 24,
    color: AppColors.onSurface,
  );

  static const headlineMd = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 20,
    fontWeight: FontWeight.w700,
    height: 26 / 20,
    color: AppColors.onSurface,
  );

  static const title = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 16,
    fontWeight: FontWeight.w700,
    height: 22 / 16,
    color: AppColors.onSurface,
  );

  static const body = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 14,
    fontWeight: FontWeight.w400,
    height: 20 / 14,
    color: AppColors.onSurface,
  );

  static const bodyLarge = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 16,
    fontWeight: FontWeight.w400,
    height: 24 / 16,
    color: AppColors.onSurface,
  );

  static const label = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 20 / 14,
    letterSpacing: 0.25,
    color: AppColors.onSurface,
  );

  static const labelSm = TextStyle(
    fontFamily: 'RedHatText',
    fontSize: 12,
    fontWeight: FontWeight.w600,
    height: 16 / 12,
    letterSpacing: 0.5,
    color: AppColors.onSurface,
  );

  static const mono = TextStyle(
    fontFamily: 'SplineSansMono',
    fontSize: 14,
    fontWeight: FontWeight.w600,
    height: 20 / 14,
    color: AppColors.onSurface,
  );
}

class AppTheme {
  static ThemeData light() {
    final scheme =
        ColorScheme.fromSeed(
          seedColor: AppColors.primary,
          brightness: Brightness.light,
        ).copyWith(
          primary: AppColors.primary,
          onPrimary: AppColors.onPrimary,
          secondary: AppColors.secondary,
          onSecondary: AppColors.onSecondary,
          surface: AppColors.surface,
          onSurface: AppColors.onSurface,
          onSurfaceVariant: AppColors.onSurfaceVariant,
          outline: AppColors.outline,
          outlineVariant: AppColors.outlineVariant,
          error: AppColors.error,
          onError: AppColors.onError,
        );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: AppColors.surface,
      fontFamily: 'RedHatText',
      textTheme: const TextTheme(
        displayLarge: AppTextStyles.display,
        displayMedium: AppTextStyles.displayMobile,
        headlineLarge: AppTextStyles.headline,
        headlineMedium: AppTextStyles.displayMobile,
        titleMedium: AppTextStyles.title,
        bodyLarge: AppTextStyles.bodyLarge,
        bodyMedium: AppTextStyles.body,
        labelLarge: AppTextStyles.label,
        labelSmall: AppTextStyles.labelSm,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surfaceContainerLow,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 16,
        ),
        prefixIconColor: AppColors.outline,
        suffixIconColor: AppColors.outline,
        hintStyle: AppTextStyles.bodyLarge.copyWith(color: AppColors.outline),
        errorStyle: AppTextStyles.labelSm.copyWith(color: AppColors.error),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.outline),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.outline),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.primary, width: 1.8),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.error),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.error, width: 1.8),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: AppColors.primary,
        contentTextStyle: AppTextStyles.body.copyWith(
          color: AppColors.onPrimary,
        ),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: AppColors.primary,
      ),
      dividerColor: AppColors.outlineVariant,
    );
  }
}
