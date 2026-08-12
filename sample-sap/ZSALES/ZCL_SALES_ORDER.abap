*----------------------------------------------------------------------*
* Class ZCL_SALES_ORDER
* Sales Order Processing
*
* Handles sales order creation and validation.
* Cross-module dependency: uses ZCL_VENDOR_CHECK from procurement
* to validate vendor-customer relationships.
*----------------------------------------------------------------------*
CLASS zcl_sales_order DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    METHODS create_order
      IMPORTING
        iv_customer  TYPE kunnr
        iv_material  TYPE matnr
        iv_quantity   TYPE menge_d
      RETURNING VALUE(rv_order_number) TYPE vbeln.

    METHODS validate_customer
      IMPORTING iv_customer TYPE kunnr
      RETURNING VALUE(rv_valid) TYPE abap_bool.

  PRIVATE SECTION.

    DATA: mo_customer_check TYPE REF TO zcl_customer_check.

    METHODS check_availability
      IMPORTING
        iv_material TYPE matnr
        iv_quantity TYPE menge_d
      RETURNING VALUE(rv_available) TYPE abap_bool.

ENDCLASS.

CLASS zcl_sales_order IMPLEMENTATION.

  METHOD create_order.
    IF validate_customer( iv_customer ) = abap_false.
      RETURN.
    ENDIF.

    IF check_availability( iv_material = iv_material
                           iv_quantity = iv_quantity ) = abap_false.
      RETURN.
    ENDIF.

    " Direct BAPI call — should use Released API
    CALL FUNCTION 'BAPI_SALESORDER_CREATEFROMDAT2'
      EXPORTING
        order_header_in = VALUE bapisdh1( doc_type = 'OR' )
      IMPORTING
        salesdocument   = rv_order_number.
  ENDMETHOD.

  METHOD validate_customer.
    CREATE OBJECT mo_customer_check.
    rv_valid = mo_customer_check->is_creditworthy( iv_customer ).
  ENDMETHOD.

  METHOD check_availability.
    " Direct ATP check — hardcoded plant
    SELECT SINGLE labst FROM mard
      INTO @DATA(lv_stock)
      WHERE matnr = @iv_material
        AND werks = '1000'.  " Hardcoded plant!

    rv_available = COND #( WHEN lv_stock >= iv_quantity THEN abap_true
                           ELSE abap_false ).
  ENDMETHOD.

ENDCLASS.
