PROVINCIAS_VALIDAS = {
    "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
    "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
    "21", "22", "23", "24", "30",
}


def _provincia_valida(numero):
    return numero[:2] in PROVINCIAS_VALIDAS


def _modulo_10(primeros_nueve):
    coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2]
    total = 0
    for digito, coeficiente in zip(primeros_nueve, coeficientes):
        producto = int(digito) * coeficiente
        total += producto - 9 if producto > 9 else producto
    return 0 if total % 10 == 0 else 10 - (total % 10)


def _modulo_11(digitos, coeficientes):
    total = sum(int(digito) * coeficiente for digito, coeficiente in zip(digitos, coeficientes))
    residuo = total % 11
    return 0 if residuo == 0 else 11 - residuo


def validar_cedula(numero: str) -> bool:
    if not isinstance(numero, str) or not numero.isdigit() or len(numero) != 10:
        return False
    if not _provincia_valida(numero) or int(numero[2]) > 5:
        return False
    return _modulo_10(numero[:9]) == int(numero[9])


def validar_ruc(numero: str) -> bool:
    if not isinstance(numero, str) or not numero.isdigit() or len(numero) != 13:
        return False
    if not _provincia_valida(numero) or int(numero[10:13]) < 1:
        return False

    tercer_digito = numero[2]
    if tercer_digito <= "5":
        return validar_cedula(numero[:10])
    if tercer_digito == "6":
        return _modulo_11(numero[:8], [3, 2, 7, 6, 5, 4, 3, 2]) == int(numero[8])
    if tercer_digito == "9":
        return _modulo_11(numero[:9], [4, 3, 2, 7, 6, 5, 4, 3, 2]) == int(numero[9])
    return False
